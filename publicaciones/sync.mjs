// Sube publicaciones/calendario.json (todos los locales) a la tabla «publicaciones» de D1.
// Uso: node publicaciones/sync.mjs     · mantiene «avisado» si no cambia la hora · borra lo que ya no está en el JSON
// calendario.json es la misma lista que la tarjeta «Publicaciones» de la Zona de Trabajo (no va a git: lleva textos de otros locales).
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const dir = new URL('.', import.meta.url).pathname;
const lista = JSON.parse(readFileSync(dir + 'calendario.json', 'utf8'));
const q = v => v == null || v === '' ? 'NULL' : "'" + String(v).replace(/'/g, "''") + "'";
const clave = p => `${p.cuando}|${p.m || 'Hokusai'}|${p.titulo}`;
let sql = readFileSync(dir + 'tablas.sql', 'utf8') + '\n';
for (const p of lista) {
  sql += `INSERT INTO publicaciones (clave,cuando,local,red,tipo,titulo,archivo,pie,nota,estado) VALUES (${q(clave(p))},${q(p.cuando)},${q(p.m || 'Hokusai')},${q(p.red)},${q(p.tipo)},${q(p.titulo)},${q(p.archivo)},${q(p.pie)},${q(p.nota)},${q(p.estado || 'pendiente')})
  ON CONFLICT(clave) DO UPDATE SET red=excluded.red,tipo=excluded.tipo,archivo=excluded.archivo,pie=excluded.pie,nota=excluded.nota,estado=excluded.estado;\n`;
}
sql += `DELETE FROM publicaciones WHERE clave IS NULL OR clave NOT IN (${lista.map(p => q(clave(p))).join(',') || "''"});\n`;
const f = '/tmp/hokusai-publicaciones.sql';
writeFileSync(f, sql);
execFileSync('npx', ['--yes', 'wrangler@4', 'd1', 'execute', 'hokusai', '--remote', '--yes', '--file', f], { stdio: 'inherit', cwd: dir + '..' });
console.log(`✓ ${lista.length} publicaciones en D1`);
