// Analiza server.js: por cada herramienta, compara las claves del esquema con las
// que el handler reenvia al puente. Detecta donde la identidad no es equivalente.
import { readFileSync } from 'node:fs';

const texto = readFileSync(new URL('../src/server.js', import.meta.url), 'utf8');

// Divide por llamadas server.tool( ... );
const bloques = [];
const marca = 'server.tool(';
let pos = 0;
while ((pos = texto.indexOf(marca, pos)) !== -1) {
  let i = pos + marca.length;
  let nivel = 1;
  let enCadena = null;
  const inicio = i;
  for (; i < texto.length; i++) {
    const c = texto[i];
    if (enCadena) {
      if (c === '\\') { i++; continue; }
      if (c === enCadena) enCadena = null;
      continue;
    }
    if (c === "'" || c === '"' || c === '`') { enCadena = c; continue; }
    if (c === '(') nivel++;
    else if (c === ')') { nivel--; if (nivel === 0) break; }
  }
  bloques.push(texto.slice(inicio, i));
  pos = i;
}

const resultado = [];
for (const bloque of bloques) {
  const nombre = bloque.match(/^\s*'([a-z_0-9]+)'/)?.[1];
  if (!nombre) continue;

  // Localizar el handler: wrap( ... ) al final.
  const iWrap = bloque.lastIndexOf('wrap(');
  if (iWrap < 0) continue;
  const handler = bloque.slice(iWrap);

  const llamada = handler.match(/bridge\.call\('([a-z_]+)'(?:\s*,\s*([^)]*))?\)/);
  const esIdentidadArgs = /\{\s*\.\.\./.test(handler) || /\(\s*args\s*\)/.test(handler);
  const desestructurado = handler.match(/\(\s*\{([^}]*)\}/);
  const clavesEnviadas = handler.match(/bridge\.call\('[a-z_]+',\s*\{([^}]*)\}/);
  const lista = (s) => (s || '')
    .split(',')
    .map((x) => x.trim().replace(/:.*$/, ''))
    .filter(Boolean);

  // Claves del esquema: tercera parte del bloque, entre la descripcion y wrap(.
  const iEsquemaIni = bloque.indexOf('},', bloque.indexOf("',") + 2);
  const esquemaTexto = bloque.slice(0, iWrap);
  const clavesEsquema = [...esquemaTexto.matchAll(/^\s{4}([a-zA-Z_][a-zA-Z_0-9]*):/gm)].map((m) => m[1]);

  resultado.push({
    nombre,
    comando: llamada?.[1] ?? null,
    identidad: esIdentidadArgs && !desestructurado ? true : 'revisar',
    clavesEsquema,
    clavesEnviadas: clavesEnviadas ? lista(clavesEnviadas[1]) : desestructurado ? lista(desestructurado[1]) : 'todas',
  });
}

console.log('herramientas analizadas:', resultado.length);
for (const r of resultado) {
  if (r.clavesEnviadas === 'todas' || r.identidad === true) continue;
  const faltan = r.clavesEsquema.filter((k) => !r.clavesEnviadas.includes(k));
  const extra = r.clavesEnviadas.filter((k) => !r.clavesEsquema.includes(k));
  if (faltan.length || extra.length) {
    console.log(`${r.nombre.padEnd(28)} comando=${String(r.comando).padEnd(26)} omite=[${faltan}] extra=[${extra}]`);
  }
}
