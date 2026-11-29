import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, extname, basename } from "node:path";
import { execSync } from "node:child_process";
import zlib from "node:zlib";

const EOCD_SIGNATURE = 0x06054b50;
const CD_SIGNATURE = 0x02014b50;
const LOCAL_SIGNATURE = 0x04034b50;

function littleEndianHex(n) {
  return n.toString(16).padStart(8, "0");
}

function encodeAsciiLow(bytes) {
  const out = new Uint8Array(bytes.byteLength ?? bytes.length);
  for (let i = 0; i < bytes.length; i++) {
    out[i] = bytes[i] & 0xff;
  }
  return out;
}

function crc32(buf) {
  let crc = 0xffffffff;
  const table = (() => {
    const t = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let j = 0; j < 8; j++) {
        if (c & 1) {
          c = 0xedb88320 ^ (c >>> 1);
        } else {
          c = c >>> 1;
        }
      }
      t[i] = c >>> 0;
    }
    return t;
  })();
  const u8 = typeof buf === "string" ? Buffer.from(buf, "utf8") : buf;
  for (let i = 0; i < u8.length; i++) {
    crc = (crc >>> 8) ^ table[(crc ^ u8[i]) & 0xff];
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makeUint8FromBuf(buf) {
  if (buf instanceof Uint8Array) return buf;
  if (Buffer.isBuffer(buf)) return new Uint8Array(buf);
  if (ArrayBuffer.isView(buf)) return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
  return new TextEncoder().encode(buf);
}

function uint8Slice(buf, start, end) {
  return buf.subarray(start, end);
}

function uint8Concat(partitions) {
  let len = 0;
  for (const p of partitions) len += p.length;
  const out = new Uint8Array(len);
  let off = 0;
  for (const p of partitions) {
    out.set(p, off);
    off += p.length;
  }
  return out;
}

function makeBufferFromBytes(bytes) {
  return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}

function readUint16LE(buf, off) {
  return buf[off] | (buf[off + 1] << 8);
}

function readUint32LE(buf, off) {
  return buf[off] | (buf[off + 1] << 8) | (buf[off + 2] << 16) | (buf[off + 3] << 24);
}

export class ZipLocalHeader {
  constructor(
    fileName,
    extra,
    compressionMethod,
    compressedSize,
    uncompressedSize,
    crc32,
    localHeaderOffset,
    data
  ) {
    this.fileName = fileName;
    this.extra = extra;
    this.compressionMethod = compressionMethod;
    this.compressedSize = compressedSize;
    this.uncompressedSize = uncompressedSize;
    this.crc32 = crc32;
    this.localHeaderOffset = localHeaderOffset;
    this.data = data;
  }
}

export function parseZipLocalHeaders(buf) {
  const entries = [];
  const u8 = makeUint8FromBuf(buf);
  let pos = 0;
  let count = 0;
  while (pos + 30 <= u8.length && count < 20000) {
    if (readUint32LE(u8, pos) !== LOCAL_SIGNATURE) {
      pos++;
      continue;
    }
    const compressionMethod = readUint16LE(u8, pos + 8);
    const lastModFileTime = readUint16LE(u8, pos + 12);
    const lastModFileDate = readUint16LE(u8, pos + 14);
    const crc32 = readUint32LE(u8, pos + 14 + 2);
    const compressedSize = readUint32LE(u8, pos + 14 + 2 + 4 - 4 + 4);
    const uncompressedSize = readUint32LE(u8, pos + 14 + 2 + 4 - 4 + 4 + 4);
    const fileNameLength = readUint16LE(u8, pos + 26);
    const extraFieldLength = readUint16LE(u8, pos + 28);
    const nameStart = pos + 30;
    const nameEnd = nameStart + fileNameLength;
    if (!fileNameLength || nameEnd > u8.length) {
      pos++;
      continue;
    }
    const fileName = new TextDecoder().decode(u8.slice(nameStart, nameEnd));
    const extraStart = nameEnd;
    const extraEnd = extraStart + extraFieldLength;
    const extra = extraEnd <= u8.length ? u8.slice(extraStart, extraEnd) : new Uint8Array(0);
    const dataStart = extraEnd;
    let dataEnd = dataStart;
    if (compressionMethod === 0 && uncompressedSize <= 0xffffffff) {
      dataEnd = dataStart + uncompressedSize;
    } else if (compressedSize > 0 && compressedSize <= 0xffffffff) {
      dataEnd = dataStart + compressedSize;
    } else {
      dataEnd = dataStart + (uncompressedSize || 0);
    }
    if (dataEnd > u8.length) {
      pos++;
      continue;
    }
    const data = u8.slice(dataStart, dataEnd);
    entries.push(
      new ZipLocalHeader(
        fileName,
        extra,
        compressionMethod,
        compressedSize,
        uncompressedSize,
        crc32,
        pos,
        data
      )
    );
    pos = dataEnd;
    count++;
  }
  return entries;
}

export function readZipDirectoryFromBuffer(buf) {
  const u8 = makeUint8FromBuf(buf);
  const len = u8.length;
  let eocdPos = -1;
  for (let p = len - 4; p >= 0; p--) {
    if (readUint32LE(u8, p) === EOCD_SIGNATURE) {
      eocdPos = p;
      break;
    }
  }
  if (eocdPos < 0) {
    return { ok: false, reason: "no EOCD signature found" };
  }
  const diskNumber = readUint16LE(u8, eocdPos + 4);
  const startDisk = readUint16LE(u8, eocdPos + 6);
  const entriesOnDisk = readUint16LE(u8, eocdPos + 8);
  const totalEntries = readUint16LE(u8, eocdPos + 10);
  const centralDirectorySize = readUint32LE(u8, eocdPos + 12);
  const centralDirectoryOffset = readUint32LE(u8, eocdPos + 16);
  const commentLength = readUint16LE(u8, eocdPos + 16 + 4);
  const commentStart = eocdPos + 20;
  const commentEnd = commentStart + commentLength;
  const comment =
    commentEnd <= u8.length
      ? new TextDecoder().decode(u8.slice(commentStart, commentEnd))
      : "";

  if (centralDirectoryOffset + centralDirectorySize > len) {
    return { ok: false, reason: "central directory out of bounds" };
  }
  if (centralDirectorySize === 0 && totalEntries > 0) {
    return { ok: false, reason: "central directory size is zero but entries > 0" };
  }

  const localEntries = parseZipLocalHeaders(u8);
  const localByName = new Map(localEntries.map((e) => [e.fileName, e]));

  const directoryEntries = [];
  let pos = centralDirectoryOffset;
  let parsedCount = 0;
  let parseLimit = centralDirectorySize + centralDirectoryOffset;
  while (
    pos + 46 <= parseLimit &&
    parsedCount < Math.max(totalEntries, 5000)
  ) {
    if (readUint32LE(u8, pos) !== CD_SIGNATURE) break;
    const versionMadeBy = readUint16LE(u8, pos + 4);
    const versionNeeded = readUint16LE(u8, pos + 6);
    const flags = readUint16LE(u8, pos + 8);
    const compressionMethod = readUint16LE(u8, pos + 10);
    const lastModFileTime = readUint16LE(u8, pos + 12);
    const lastModFileDate = readUint16LE(u8, pos + 14);
    const crc32 = readUint32LE(u8, pos + 16);
    const compressedSize = readUint32LE(u8, pos + 20);
    const uncompressedSize = readUint32LE(u8, pos + 24);
    const fileNameLength = readUint16LE(u8, pos + 28);
    const extraFieldLength = readUint16LE(u8, pos + 30);
    const fileCommentLength = readUint16LE(u8, pos + 32);
    const diskNumberStart = readUint16LE(u8, pos + 34);
    const internalFileAttributes = readUint16LE(u8, pos + 36);
    const externalFileAttributes = readUint32LE(u8, pos + 38);
    const relativeHeaderOffset = readUint32LE(u8, pos + 42);
    const nameStart = pos + 46;
    const nameEnd = nameStart + fileNameLength;
    if (!fileNameLength || nameEnd > parseLimit) break;
    const fileName = new TextDecoder().decode(u8.slice(nameStart, nameEnd));
    const extraStart = nameEnd;
    const extraEnd = extraStart + extraFieldLength;
    const fileCommentStart = extraEnd;
    const fileCommentEnd = fileCommentStart + fileCommentLength;
    const extra = extraEnd <= parseLimit ? u8.slice(extraStart, extraEnd) : new Uint8Array(0);
    const fileComment =
      fileCommentEnd <= parseLimit
        ? new TextDecoder().decode(u8.slice(fileCommentStart, fileCommentEnd))
        : "";
    directoryEntries.push({
      fileName,
      versionMadeBy,
      versionNeeded,
      flags,
      compressionMethod,
      lastModFileTime,
      lastModFileDate,
      crc32,
      compressedSize,
      uncompressedSize,
      extra,
      fileComment,
      diskNumberStart,
      internalFileAttributes,
      externalFileAttributes,
      relativeHeaderOffset,
      localEntry: localByName.get(fileName) ?? null,
    });
    pos += 46 + fileNameLength + extraFieldLength + fileCommentLength;
    parsedCount++;
  }

  if (parsedCount !== totalEntries) {
    return {
      ok: true,
      directoryEntries,
      centralDirectorySize,
      centralDirectoryOffset,
      totalEntries,
      parsedCount,
      comment,
      warning: `parsed ${parsedCount} entries but EOCD says ${totalEntries}`,
      localEntriesCount: localEntries.length,
    };
  }

  return {
    ok: true,
    directoryEntries,
    centralDirectorySize,
    centralDirectoryOffset,
    totalEntries,
    parsedCount,
    comment,
    localEntriesCount: localEntries.length,
  };
}

function tryInflate(raw) {
  try {
    return new Uint8Array(
      zlib.inflateSync(
        Buffer.from(raw.buffer, raw.byteOffset, raw.byteLength)
      )
    );
  } catch (err) {
    return null;
  }
}

export function readEntryData(buf, entry) {
  if (entry.localEntry && entry.localEntry.data) {
    return entry.localEntry.data;
  }
  const localPos = entry.relativeHeaderOffset;
  if (localPos + 30 > buf.length) return null;
  const u8 = makeUint8FromBuf(buf);
  const compressionMethod = readUint16LE(u8, localPos + 8);
  const compressedSize = entry.compressedSize;
  const fileNameLength = readUint16LE(u8, localPos + 26);
  const extraFieldLength = readUint16LE(u8, localPos + 28);
  const dataStart = localPos + 30 + fileNameLength + extraFieldLength;
  const maxLen = u8.length - dataStart;
  const preferredEnd = dataStart + Math.min(compressedSize, maxLen);
  if (preferredEnd <= dataStart) return null;
  if (compressionMethod === 0) {
    return u8.slice(dataStart, preferredEnd);
  }
  if (compressionMethod === 8) {
    const raw = u8.slice(dataStart, preferredEnd);
    let inflated = tryInflate(raw);
    if (inflated && inflated.length > 0) return inflated;
    for (let window = Math.min(65536, maxLen); window > 0; window -= 4096) {
      const end = dataStart + window;
      inflated = tryInflate(u8.slice(dataStart, end));
      if (inflated && inflated.length > 0) return inflated;
    }
    return null;
  }
  return null;
}


export class DocxPackage {
  constructor(buffer, directoryResult) {
    this.buffer = buffer;
    this.directoryResult = directoryResult;
    this.byPath = new Map();
    for (const entry of directoryResult.directoryEntries ?? []) {
      this.byPath.set(entry.fileName, entry);
    }
  }

  hasEntry(name) {
    return this.byPath.has(name);
  }

  getEntry(name) {
    return this.byPath.get(name) ?? null;
  }

  getText(name) {
    const entry = this.getEntry(name);
    if (!entry) return null;
    const bytes = readEntryData(this.buffer, entry);
    if (!bytes) return null;
    return new TextDecoder().decode(bytes);
  }

  getXml(name) {
    const text = this.getText(name);
    if (text == null) return null;
    return text;
  }

  listFiles(prefix) {
    const out = [];
    for (const entry of this.directoryResult.directoryEntries ?? []) {
      if (entry.fileName.startsWith(prefix)) {
        out.push(entry.fileName);
      }
    }
    return out.sort();
  }

  fileNames() {
    return this.listFiles("");
  }
}

export function openDocxPackage(bufOrPath) {
  const buffer =
    typeof bufOrPath === "string" ? readFileSync(bufOrPath) : bufOrPath;
  const result = readZipDirectoryFromBuffer(buffer);
  if (!result.ok) {
    return { ok: false, reason: result.reason };
  }
  return { ok: true, package: new DocxPackage(buffer, result) };
}

export async function extractDocxWithPowerShell(zipPath, outDir) {
  await fsRmDir(outDir);
  mkdirSync(outDir, { recursive: true });
  const psScriptPath = join(tmpdir(), `docx-unzip-${Date.now()}.ps1`);
  const psCode = [
    '$ErrorActionPreference = "Stop"',
    '$zipPath = $args[0]',
    '$outDir = $args[1]',
    'if (!(Test-Path $zipPath)) { throw "ZIP_MISSING" }',
    'if (!(Test-Path $outDir)) { $null = New-Item -ItemType Directory -Force -Path $outDir }',
    'try {',
    '  $name = Split-Path $zipPath -Leaf',
    '  Expand-Archive -Path $zipPath -DestinationPath $outDir -Force',
    '  Write-Output "UNZIP_OK"',
    '} catch {',
    '  Write-Output "UNZIP_FAIL:$($_.Exception.Message)"',
    '  exit 1',
    '}',
    'Get-ChildItem -Path $outDir -Recurse -File | ForEach-Object { Write-Output $_.FullName }',
  ].join("\r\n");

  writeFileSync(psScriptPath, psCode, "utf8");

  const proc = await new Promise((resolve, reject) => {
    const child = require("node:child_process").spawn(
      "powershell",
      [
        "-NoProfile",
        "-ExecutionPolicy",
        "Bypass",
        "-File",
        psScriptPath,
        zipPath,
        outDir,
      ],
      {
        stdio: ["ignore", "pipe", "pipe"],
        timeout: 90000,
      }
    );
    const chunks = [];
    const errChunks = [];
    child.stdout.on("data", (c) => chunks.push(c));
    child.stderr.on("data", (c) => errChunks.push(c));
    child.on("error", reject);
    child.on("close", (code, signal) =>
      resolve({ code, signal, stdout: chunks, stderr: errChunks })
    );
  });

  const stdout = Buffer.concat(proc.stdout).toString("utf8");
  const stderr = Buffer.concat(proc.stderr).toString("utf8");
  if (proc.code !== 0 || stderr) {
    return {
      ok: false,
      reason: `powershell failed code=${proc.code} stderr=${stderr ? stderr.substring(0, 2000) : "none"} stdout=${stdout ? stdout.substring(0, 2000) : ""}`,
    };
  }
  if (!stdout.includes("UNZIP_OK")) {
    return {
      ok: false,
      reason: `unexpected powershell output: ${stdout ? stdout.substring(0, 2000) : "none"}`,
    };
  }
  return {
    ok: true,
    outDir,
    stdoutLines: stdout.split("\n").filter(Boolean).slice(1),
  };
}

export async function extractDocxWithNodeZipLib(buf, outDir) {
  const zlib = await import("node:zlib");
  const dirResult = readZipDirectoryFromBuffer(buf);
  if (!dirResult.ok) {
    return { ok: false, reason: dirResult.reason };
  }
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });

  for (const entry of dirResult.directoryEntries) {
    if (entry.fileName.endsWith("/")) {
      mkdirSync(join(outDir, entry.fileName), { recursive: true });
      continue;
    }
    const parentDir = join(outDir, entry.fileName.substring(0, entry.fileName.lastIndexOf("/")));
    mkdirSync(parentDir, { recursive: true });
    const data = readEntryData(buf, entry);
    if (!data) continue;
    writeFileSync(join(outDir, entry.fileName), makeBufferFromBytes(data));
  }

  return { ok: true, outDir };
}

export async function extractDocx(zipPathOrBuf, outDir) {
  if (typeof zipPathOrBuf === "string") {
    return extractDocxWithPowerShell(zipPathOrBuf, outDir);
  }
  try {
    return await extractDocxWithNodeZipLib(zipPathOrBuf, outDir);
  } catch (err) {
    return await extractDocxWithPowerShell(zipPathOrBuf, outDir);
  }
}

export async function unzipToTemp(zipPathOrBuf) {
  const dir = join(tmpdir(), `docx-unpack-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
  return extractDocx(zipPathOrBuf, dir);
}

export async function openDocxPromise(zipPathOrBuf) {
  if (typeof zipPathOrBuf === "string") {
    const extracted = await unzipToTemp(zipPathOrBuf);
    if (!extracted.ok) return { ok: false, reason: `unzip failed: ${extracted.reason}` };
    const dir = extracted.outDir;
    const docPath = join(dir, "word", "document.xml");
    if (!existsSync(docPath)) {
      return { ok: false, reason: "missing word/document.xml after unzip" };
    }
    const buf = readFileSync(docPath);
    const pkg = new DocxPackage(buf, {
      ok: true,
      directoryEntries: [
        {
          fileName: "word/document.xml",
          compressedSize: buf.length,
          uncompressedSize: buf.length,
          compressionMethod: 0,
          relativeHeaderOffset: 0,
          localEntry: null,
          extra: new Uint8Array(0),
          fileComment: "",
          versionMadeBy: 0,
          versionNeeded: 0,
          flags: 0,
          lastModFileTime: 0,
          lastModFileDate: 0,
          crc32: crc32(buf),
          diskNumberStart: 0,
          internalFileAttributes: 0,
          externalFileAttributes: 0,
        },
      ],
      centralDirectorySize: 46,
      centralDirectoryOffset: 0,
      totalEntries: 1,
      parsedCount: 1,
      comment: "",
      localEntriesCount: 1,
    });
    pkg._fullBuffer = readFileSync(zipPathOrBuf);
    return { ok: true, package: pkg, dir };
  }
  const pkg = new DocxPackage(zipPathOrBuf, readZipDirectoryFromBuffer(zipPathOrBuf));
  pkg._fullBuffer = zipPathOrBuf;
  return { ok: true, package: pkg, dir: null };
}

export function crc32FromString(str) {
  return crc32(str);
}

export function crc32FromBuf(buf) {
  if (typeof buf === "string") return crc32(buf);
  if (buf instanceof Uint8Array) return crc32(buf);
  return crc32(Buffer.isBuffer(buf) ? buf : Buffer.from(buf));
}
