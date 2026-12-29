/* Crea el primer administrador e imprime su enlace para poner la contraseña.
   Uso: npm run admin -- correo "Nombre" https://direccion-del-sitio [--local] */
import { spawnSync } from 'node:child_process';
import { createHash, randomBytes, randomUUID } from 'node:crypto';

const local = process.argv.includes('--local');
const [correo, nombre, sitio] = process.argv.slice(2).filter((a) => a !== '--local');
if (!sitio) {
  console.error('Uso: npm run admin -- correo "Nombre" https://direccion-del-sitio [--local]');
  process.exit(1);
}
const sql = (t) => `'${t.replaceAll("'", "''")}'`;
const token = randomBytes(32).toString('hex');
const ahora = Math.floor(Date.now() / 1000);
const quien = `(SELECT id FROM usuarios WHERE correo = ${sql(correo.toLowerCase())})`;
const orden = [
  `INSERT INTO usuarios (id, correo, nombre, rol, creado) VALUES (${sql(randomUUID())}, ${sql(correo.toLowerCase())}, ${sql(nombre)}, 'admin', ${ahora}) ON CONFLICT (correo) DO UPDATE SET rol = 'admin', activo = 1`,
  `DELETE FROM enlaces WHERE usuario = ${quien}`,
  `INSERT INTO enlaces (token, usuario, vence) VALUES (${sql(createHash('sha256').update(token).digest('hex'))}, ${quien}, ${ahora + 3 * 86400})`,
].join('; ');
const r = spawnSync('npx', ['wrangler', 'd1', 'execute', 'maktub', local ? '--local' : '--remote', '--yes', '--command', orden], { stdio: ['ignore', 'ignore', 'inherit'] });
if (r.status !== 0) process.exit(r.status ?? 1);
console.log(`Enlace para crear la contraseña (sirve una vez, durante 3 días):\n${sitio.replace(/\/$/, '')}/cuenta/#enlace=${token}`);
