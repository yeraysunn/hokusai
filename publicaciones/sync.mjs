// Sube publicaciones/calendario.json a la tabla «publicaciones» de D1 (crea las tablas si faltan).
// Uso: node publicaciones/sync.mjs        (mantiene «avisado» de las que ya existían)
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const dir = new URL('.', import.meta.url).pathname;
const lista = JSON.parse(readFileSync(dir + 'calendario.json', 'utf8'));
const q = v => v == null || v === '' ? 'NULL' : "'" + String(v).replace(/'/g, "''") + "'";
let sql = readFileSync(dir + 'tablas.sql', 'utf8') + '\n';
for (const p of lista) {
  sql += `INSERT INTO publicaciones (id,cuando,red,tipo,titulo,archivo,pie,nota,estado) VALUES (${p.id},${q(p.cuando)},${q(p.red)},${q(p.tipo)},${q(p.titulo)},${q(p.archivo)},${q(p.pie)},${q(p.nota)},${q(p.estado || 'pendiente')})
  ON CONFLICT(id) DO UPDATE SET avisado=CASE WHEN cuando=excluded.cuando THEN avisado ELSE 0 END, cuando=excluded.cuando,red=excluded.red,tipo=excluded.tipo,titulo=excluded.titulo,archivo=excluded.archivo,pie=excluded.pie,nota=excluded.nota,estado=excluded.estado;\n`;
}
const ids = lista.map(p => p.id).join(',') || '0';
sql += `DELETE FROM publicaciones WHERE id NOT IN (${ids});\n`;
const f = '/tmp/hokusai-publicaciones.sql';
writeFileSync(f, sql);
execFileSync('npx', ['--yes', 'wrangler@4', 'd1', 'execute', 'hokusai', '--remote', '--yes', '--file', f], { stdio: 'inherit', cwd: dir + '..' });
console.log(`✓ ${lista.length} publicaciones en D1`);
