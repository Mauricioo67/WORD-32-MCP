import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const tool = process.argv[2];
const rawArgs = process.argv[3] || "{}";
const workdir = process.argv[4] || "C:/Users/HP/Downloads/proyecto/POS";

const transport = new StdioClientTransport({
  command: process.execPath,
  args: ["C:/Users/HP/Downloads/mcp/word-mcp/src/servidor.js"],
  cwd: workdir,
  stderr: "inherit",
});

const client = new Client({ name: "buffy-word-client", version: "1.0.0" });
await client.connect(transport);

if (tool === "--list") {
  const { tools } = await client.listTools();
  console.log(`TOTAL: ${tools.length}`);
  for (const t of tools) console.log(`- ${t.name}: ${(t.description || "").split("\n")[0]}`);
} else {
  const args = JSON.parse(rawArgs);
  const res = await client.callTool({ name: tool, arguments: args });
  const out = (res.content || [])
    .map((c) => (c.type === "text" ? c.text : `[${c.type}]`))
    .join("\n");
  console.log(out.slice(0, 8000));
  if (res.isError) process.exitCode = 1;
}

await client.close();
