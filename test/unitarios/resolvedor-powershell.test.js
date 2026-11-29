import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import {
  bitsDePowerShell,
  bitsDelEjecutable,
  detectarWord,
  resolverPowerShell,
} from '../../src/infraestructura/resolvedor-powershell.js';

const esWindows = process.platform === 'win32';

test('lee la arquitectura real de un ejecutable PE', { skip: !esWindows }, () => {
  const bits = bitsDelEjecutable(process.execPath);
  assert.ok(bits === 32 || bits === 64, `bits inesperados: ${bits}`);
});

test('devuelve null para archivos que no son PE', () => {
  const carpeta = mkdtempSync(path.join(tmpdir(), 'word-mcp-'));
  const falso = path.join(carpeta, 'no-es-un-pe.txt');
  writeFileSync(falso, 'esto no es un ejecutable');

  assert.equal(bitsDelEjecutable(falso), null);
  assert.equal(bitsDelEjecutable(path.join(carpeta, 'no-existe.exe')), null);
});

test('detectarWord encuentra Word y su arquitectura en este equipo', { skip: !esWindows }, () => {
  const word = detectarWord();
  assert.equal(word.encontrado, true);
  assert.ok(word.ruta.toLowerCase().endsWith('winword.exe'));
  assert.ok(word.bits === 32 || word.bits === 64);
});

test('WORD_MCP_WORD_BITNESS fuerza la arquitectura esperada', { skip: !esWindows }, () => {
  const previo = process.env.WORD_MCP_WORD_BITNESS;
  try {
    process.env.WORD_MCP_WORD_BITNESS = '64';
    assert.equal(detectarWord().bits, 64);
    process.env.WORD_MCP_WORD_BITNESS = '32';
    assert.equal(detectarWord().bits, 32);
  } finally {
    if (previo === undefined) delete process.env.WORD_MCP_WORD_BITNESS;
    else process.env.WORD_MCP_WORD_BITNESS = previo;
  }
});

test('resolverPowerShell elige un interprete existente y avisa si no coincide', { skip: !esWindows }, () => {
  const resuelto = resolverPowerShell({ verificarBits: false });
  assert.ok(resuelto.ejecutable, 'deberia haber un PowerShell');
  assert.ok(Array.isArray(resuelto.avisos));
  assert.equal(typeof resuelto.word.encontrado, 'boolean');
});

test('resolverPowerShell respeta WORD_MCP_POWERSHELL', { skip: !esWindows }, () => {
  const previo = process.env.WORD_MCP_POWERSHELL;
  try {
    process.env.WORD_MCP_POWERSHELL = 'C:\\ruta\\inventada\\powershell.exe';
    const resuelto = resolverPowerShell({ verificarBits: false });
    assert.equal(resuelto.ejecutable, 'C:\\ruta\\inventada\\powershell.exe');
  } finally {
    if (previo === undefined) delete process.env.WORD_MCP_POWERSHELL;
    else process.env.WORD_MCP_POWERSHELL = previo;
  }
});

test('bitsDePowerShell informa la arquitectura del interprete', { skip: !esWindows }, () => {
  const resuelto = resolverPowerShell({ verificarBits: false });
  const bits = bitsDePowerShell(resuelto.ejecutable);
  assert.ok(bits === 32 || bits === 64);
});

test('bitsDePowerShell devuelve null si el ejecutable no existe', () => {
  assert.equal(bitsDePowerShell('C:\\no\\existe\\powershell.exe'), null);
});

// ---------------------------------------------------------------- ramas raras

const WORD_32 = {
  encontrado: true,
  ruta: 'C:\\Oficina\\WINWORD.EXE',
  bits: 32,
  forzado: false,
};

/** Ejecuta una accion con una variable de entorno temporal y la restaura. */
function conEntorno(clave, valor, accion) {
  const previo = process.env[clave];
  try {
    if (valor === undefined) delete process.env[clave];
    else process.env[clave] = valor;
    return accion();
  } finally {
    if (previo === undefined) delete process.env[clave];
    else process.env[clave] = previo;
  }
}

test('un PE con una arquitectura desconocida devuelve null', () => {
  const carpeta = mkdtempSync(path.join(tmpdir(), 'word-mcp-'));
  const pe = path.join(carpeta, 'arquitectura-rara.exe');
  const buf = Buffer.alloc(0x200);
  buf.write('MZ', 0, 'ascii');
  buf.writeUInt32LE(0x80, 0x3c); // e_lfanew
  buf.write('PE\0\0', 0x80, 'ascii');
  buf.writeUInt16LE(0x0200, 0x84); // maquina que no es x86/x64/ARM64
  writeFileSync(pe, buf);

  assert.equal(bitsDelEjecutable(pe), null);
});

test('detectarWord no encontrado cuando ninguna ruta existe', () => {
  const word = detectarWord({ existe: () => false });
  assert.equal(word.encontrado, false);
  assert.equal(word.ruta, null);
  assert.equal(word.forzado, false);
  assert.ok(Array.isArray(word.probadas));
  assert.equal(word.probadas.length, 0);
});

test('fuera de Windows no intenta COM y lo avisa', () => {
  const resuelto = resolverPowerShell({
    plataforma: 'linux',
    detectar: () => WORD_32,
  });
  assert.equal(resuelto.bits, null);
  assert.ok(resuelto.avisos.some((aviso) => aviso.includes('no Windows')));
  assert.equal(resuelto.word.bits, 32);
});

test('WORD_MCP_POWERSHELL de otra arquitectura genera el aviso correspondiente', () => {
  conEntorno('WORD_MCP_POWERSHELL', 'C:\\Otro\\powershell.exe', () => {
    const resuelto = resolverPowerShell({ detectar: () => WORD_32, medirBits: () => 64 });
    assert.equal(resuelto.ejecutable, 'C:\\Otro\\powershell.exe');
    assert.ok(
      resuelto.avisos.some((aviso) =>
        aviso.includes('PowerShell de 64 bits pero Word es de 32 bits')
      )
    );
  });
});

test('candidato inexistente se anota y se pasa al siguiente', () => {
  const resuelto = resolverPowerShell({
    detectar: () => WORD_32,
    existe: (ruta) => !ruta.includes('SysWOW64'),
    medirBits: () => 32,
  });
  assert.match(resuelto.ejecutable, /System32/);
  assert.equal(resuelto.intentos[0].motivo, 'no existe');
  assert.equal(resuelto.intentos[1].ok, true);
});

test('interprete que no responde a la comprobacion se descarta', () => {
  const resuelto = resolverPowerShell({
    detectar: () => WORD_32,
    existe: () => true,
    medirBits: () => null,
  });
  assert.equal(resuelto.ejecutable, null);
  assert.ok(resuelto.intentos.every((i) => i.motivo === 'no respondio a la comprobacion'));
  assert.match(resuelto.error, /PowerShell de 32 bits/);
});

test('candidato de arquitectura distinta a la deseada se descarta', () => {
  const resuelto = resolverPowerShell({
    detectar: () => WORD_32,
    existe: () => true,
    medirBits: () => 64,
  });
  assert.equal(resuelto.ejecutable, null);
  assert.ok(resuelto.intentos.every((i) => i.motivo === 'es de 64 bits y Word de 32'));
  assert.match(resuelto.error, /PowerShell de 32 bits/);
});

test('si no existen los candidatos usa el PowerShell del PATH', () => {
  const resuelto = resolverPowerShell({
    detectar: () => WORD_32,
    existe: () => false,
    medirBits: (ejecutable) => (ejecutable === 'powershell' ? 32 : null),
  });
  assert.equal(resuelto.ejecutable, 'powershell');
  assert.equal(resuelto.bits, 32);
  assert.ok(resuelto.avisos.some((aviso) => aviso.includes('PowerShell del PATH')));
});

test('sin Word conocido ni candidato utilizable informa el error general', () => {
  const resuelto = resolverPowerShell({
    detectar: () => ({ encontrado: false, ruta: null, bits: null, forzado: false }),
    existe: () => false,
    medirBits: () => null,
  });
  assert.equal(resuelto.ejecutable, null);
  assert.match(resuelto.error, /ningun PowerShell utilizable/);
});

test('un PE con la firma PE corrupta devuelve null', () => {
  const carpeta = mkdtempSync(path.join(tmpdir(), 'word-mcp-'));
  const pe = path.join(carpeta, 'firma-rara.exe');
  const buf = Buffer.alloc(0x200);
  buf.write('MZ', 0, 'ascii');
  buf.writeUInt32LE(0x40, 0x3c); // e_lfanew apunta a basura, no a "PE\0\0"
  buf.write('NOPE', 0x40, 'ascii');
  writeFileSync(pe, buf);

  assert.equal(bitsDelEjecutable(pe), null);
});

test('una cabecera PE ARM64 se lee como 64 bits', () => {
  const carpeta = mkdtempSync(path.join(tmpdir(), 'word-mcp-'));
  const pe = path.join(carpeta, 'arm64.exe');
  const buf = Buffer.alloc(0x200);
  buf.write('MZ', 0, 'ascii');
  buf.writeUInt32LE(0x80, 0x3c);
  buf.write('PE\0\0', 0x80, 'ascii');
  buf.writeUInt16LE(0xaa64, 0x84); // IMAGE_FILE_MACHINE_ARM64
  writeFileSync(pe, buf);

  assert.equal(bitsDelEjecutable(pe), 64);
});

test('detectarWord conserva la arquitectura forzada aunque no encuentre Word', () => {
  conEntorno('WORD_MCP_WORD_BITNESS', '64', () => {
    const word = detectarWord({ existe: () => false });
    assert.equal(word.encontrado, false);
    assert.equal(word.bits, 64);
    assert.equal(word.forzado, false);
  });
});

test('detectarWord descarta candidatos cuya cabecera PE no se puede leer', () => {
  conEntorno('WORD_MCP_WORD_BITNESS', undefined, () => {
    const word = detectarWord({ existe: () => true, leerBits: () => null });
    assert.equal(word.encontrado, false);
    assert.ok(word.probadas.length > 0);
    assert.ok(word.probadas.every((p) => p.bits === null));
  });
});

test('fuera de Windows usa WORD_MCP_POWERSHELL si esta definida', () => {
  conEntorno('WORD_MCP_POWERSHELL', 'C:\\Otro\\powershell.exe', () => {
    const resuelto = resolverPowerShell({ plataforma: 'darwin', detectar: () => WORD_32 });
    assert.equal(resuelto.ejecutable, 'C:\\Otro\\powershell.exe');
  });
});

test('WORD_MCP_POWERSHELL no avisa si Word no tiene arquitectura conocida', () => {
  conEntorno('WORD_MCP_POWERSHELL', 'C:\\Otro\\powershell.exe', () => {
    const resuelto = resolverPowerShell({
      detectar: () => ({ encontrado: false, ruta: null, bits: null, forzado: false }),
      medirBits: () => 64,
    });
    assert.deepEqual(resuelto.avisos, []);
  });
});

test('con Word de 64 bits el primer candidato es el System32', () => {
  const word64 = { encontrado: true, ruta: 'C:\\Oficina\\WINWORD.EXE', bits: 64, forzado: false };
  const resuelto = resolverPowerShell({
    detectar: () => word64,
    existe: (ruta) => !ruta.includes('SysWOW64'),
    medirBits: () => 64,
  });
  assert.match(resuelto.ejecutable, /System32/);
  assert.deepEqual(resuelto.intentos, [{ ejecutable: resuelto.ejecutable, ok: true }]);
});

test('sin arquitectura conocida acepta el primer candidato medible', () => {
  const resuelto = resolverPowerShell({
    detectar: () => ({ encontrado: false, ruta: null, bits: null, forzado: false }),
    existe: () => true,
    medirBits: () => 32,
  });
  assert.ok(resuelto.ejecutable);
  assert.equal(resuelto.bits, 32);
  assert.equal(resuelto.intentos[0].ok, true);
});
