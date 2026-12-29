/* API de la Fundación Maktub. Todos los permisos se deciden aquí, no en el navegador. */

const DIA = 86400;
const DURA_SESION = 14 * DIA;
const DURA_ENLACE = 3 * DIA;
const COOKIE = '__Host-sesion';
const ROLES = ['admin', 'staff', 'donador'];

class Falla extends Error {
  constructor(estado, mensaje) { super(mensaje); this.estado = estado; }
}
const json = (datos, estado = 200, cabeceras = {}) =>
  Response.json(datos, { status: estado, headers: { 'Cache-Control': 'no-store', ...cabeceras } });

const ahora = () => Math.floor(Date.now() / 1000);
const hex = (bytes) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
const azar = () => hex(crypto.getRandomValues(new Uint8Array(32)));
const huella = async (texto) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto)));
const iguales = (a, b) => {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  return x.length === y.length && crypto.subtle.timingSafeEqual(x, y);
};

const texto = (valor, nombre, maximo) => {
  const limpio = typeof valor === 'string' ? valor.trim() : '';
  if (!limpio || limpio.length > maximo) throw new Falla(400, `Revisa este dato: ${nombre}.`);
  return limpio;
};
const leerCorreo = (valor) => {
  const correo = texto(valor, 'correo', 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) throw new Falla(400, 'Revisa el correo, parece incompleto.');
  return correo;
};
const leerRol = (valor) => {
  if (!ROLES.includes(valor)) throw new Falla(400, 'Ese rol no existe.');
  return valor;
};
// El navegador envía el resultado de PBKDF2 (ver js/api.js), nunca la contraseña.
const leerPrueba = (valor) => {
  if (typeof valor !== 'string' || !/^[0-9a-f]{64}$/.test(valor)) throw new Falla(400, 'Revisa la contraseña.');
  return valor;
};
const leerClave = (valor) => {
  if (!/^[a-z0-9_]{1,60}$/.test(valor)) throw new Falla(400, 'Ese campo no existe.');
  return valor;
};

const quien = async (peticion, db) => {
  const token = (peticion.headers.get('Cookie') || '').match(/(?:^|;\s*)__Host-sesion=([0-9a-f]{64})/)?.[1];
  if (!token) return null;
  const sesion = await huella(token);
  const usuario = await db.prepare(
    'SELECT u.id, u.correo, u.nombre, u.rol FROM sesiones s JOIN usuarios u ON u.id = s.usuario WHERE s.token = ? AND s.vence > ? AND u.activo = 1',
  ).bind(sesion, ahora()).first();
  return usuario && { ...usuario, sesion };
};
const exigir = async (c, ...roles) => {
  const usuario = await quien(c.peticion, c.db);
  if (!usuario) throw new Falla(401, 'Tu sesión terminó. Vuelve a entrar.');
  if (roles.length && !roles.includes(usuario.rol)) throw new Falla(403, 'Tu cuenta no tiene permiso para esto.');
  return usuario;
};
const publico = ({ id, correo, nombre, rol }) => ({ id, correo, nombre, rol });
const anotar = (c, usuario, accion) =>
  c.db.prepare('INSERT INTO historial (momento, usuario, accion) VALUES (?, ?, ?)').bind(ahora(), usuario.id, accion);

const abrirSesion = async (c, usuario) => {
  const token = azar();
  await c.db.batch([
    c.db.prepare('DELETE FROM sesiones WHERE vence < ?').bind(ahora()),
    c.db.prepare('INSERT INTO sesiones (token, usuario, vence) VALUES (?, ?, ?)').bind(await huella(token), usuario.id, ahora() + DURA_SESION),
  ]);
  return json(publico(usuario), 200, {
    'Set-Cookie': `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${DURA_SESION}`,
  });
};

// Cuenta los intentos de los últimos 15 minutos por conexión y por correo.
const frenar = async (c, correo) => {
  const ip = `ip:${c.peticion.headers.get('CF-Connecting-IP') || 'local'}`;
  const limites = [[ip, 20], ...(correo ? [[`correo:${correo}`, 50]] : [])];
  const desde = ahora() - 900;
  const conteos = await c.db.batch(limites.map(([origen]) =>
    c.db.prepare('SELECT COUNT(*) AS n FROM intentos WHERE origen = ? AND momento > ?').bind(origen, desde)));
  if (conteos.some((r, i) => r.results[0].n >= limites[i][1])) {
    throw new Falla(429, 'Hubo muchos intentos. Espera 15 minutos y vuelve a probar.');
  }
  return () => c.db.batch([
    c.db.prepare('DELETE FROM intentos WHERE momento <= ?').bind(desde),
    ...limites.map(([origen]) => c.db.prepare('INSERT INTO intentos (origen, momento) VALUES (?, ?)').bind(origen, ahora())),
  ]);
};

const crearEnlace = async (c, id) => {
  const token = azar();
  await c.db.batch([
    c.db.prepare('DELETE FROM enlaces WHERE usuario = ? OR vence < ?').bind(id, ahora()),
    c.db.prepare('INSERT INTO enlaces (token, usuario, vence) VALUES (?, ?, ?)').bind(await huella(token), id, ahora() + DURA_ENLACE),
  ]);
  return `${c.url.origin}/cuenta/#enlace=${token}`;
};
const usuarioDelEnlace = async (c, token) => {
  const usuario = await c.db.prepare(
    'SELECT u.id, u.correo, u.nombre, u.rol FROM enlaces e JOIN usuarios u ON u.id = e.usuario WHERE e.token = ? AND e.vence > ? AND u.activo = 1',
  ).bind(await huella(String(token)), ahora()).first();
  if (!usuario) throw new Falla(404, 'Este enlace ya se usó o se venció. Pide uno nuevo al administrador.');
  return usuario;
};
const otroUsuario = async (c, yo) => {
  if (c.id === yo.id) throw new Falla(400, 'No puedes cambiar tu propia cuenta desde aquí.');
  const usuario = await c.db.prepare('SELECT id, correo, nombre, rol FROM usuarios WHERE id = ?').bind(c.id).first();
  if (!usuario) throw new Falla(404, 'Esa cuenta ya no existe.');
  return usuario;
};

const RUTAS = {
  /* Página pública */
  'GET contenido': async (c) => {
    const [textos, fotos] = await c.db.batch([
      c.db.prepare('SELECT clave, valor FROM textos'),
      c.db.prepare('SELECT clave, id, alt, ancho, alto FROM fotos'),
    ]);
    return json({
      textos: Object.fromEntries(textos.results.map((t) => [t.clave, t.valor])),
      fotos: Object.fromEntries(fotos.results.map(({ clave, ...f }) => [clave, f])),
    });
  },
  // El id cambia con cada foto nueva, así que el navegador puede guardarla para siempre.
  'GET fotos/:id': async (c) => {
    const foto = await c.db.prepare('SELECT datos FROM fotos WHERE id = ?').bind(c.id).first();
    if (!foto) throw new Falla(404, 'Esa foto ya no existe.');
    return new Response(foto.datos, { headers: { 'Content-Type': 'text/plain', 'Cache-Control': 'public, max-age=31536000, immutable' } });
  },

  /* Cuentas */
  'GET yo': async (c) => {
    const usuario = await quien(c.peticion, c.db);
    return json({ usuario: usuario && publico(usuario), registro: c.env.REGISTRO_DONADORES === 'si' });
  },
  'POST entrar': async (c) => {
    const correo = leerCorreo(c.datos.correo);
    const prueba = leerPrueba(c.datos.prueba);
    const fallo = await frenar(c, correo);
    const usuario = await c.db.prepare('SELECT * FROM usuarios WHERE correo = ?').bind(correo).first();
    const calculada = await huella((usuario?.sal || '') + prueba);
    if (!usuario?.clave || !usuario.activo || !iguales(calculada, usuario.clave)) {
      await fallo();
      throw new Falla(401, 'El correo o la contraseña no coinciden.');
    }
    return abrirSesion(c, usuario);
  },
  'POST salir': async (c) => {
    const usuario = await quien(c.peticion, c.db);
    if (usuario) await c.db.prepare('DELETE FROM sesiones WHERE token = ?').bind(usuario.sesion).run();
    return json({}, 200, { 'Set-Cookie': `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0` });
  },
  'POST registro': async (c) => {
    if (c.env.REGISTRO_DONADORES !== 'si') throw new Falla(403, 'El registro todavía no está abierto.');
    const correo = leerCorreo(c.datos.correo);
    const nombre = texto(c.datos.nombre, 'nombre', 100);
    const prueba = leerPrueba(c.datos.prueba);
    if (c.datos.acepta !== true) throw new Falla(400, 'Para crear la cuenta necesitamos tu autorización de datos personales.');
    const contar = await frenar(c);
    await contar();
    const usuario = { id: crypto.randomUUID(), correo, nombre, rol: 'donador' };
    const sal = azar();
    const hecho = await c.db.prepare(
      'INSERT INTO usuarios (id, correo, nombre, rol, sal, clave, acepto_datos, creado) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING',
    ).bind(usuario.id, correo, nombre, 'donador', sal, await huella(sal + prueba), ahora(), ahora()).run();
    if (!hecho.meta.changes) throw new Falla(409, 'Ese correo ya tiene una cuenta. Entra con tu contraseña.');
    return abrirSesion(c, usuario);
  },
  'PATCH yo': async (c) => {
    const yo = await exigir(c);
    const nombre = texto(c.datos.nombre, 'nombre', 100);
    await c.db.prepare('UPDATE usuarios SET nombre = ? WHERE id = ?').bind(nombre, yo.id).run();
    return json(publico({ ...yo, nombre }));
  },
  'DELETE yo': async (c) => {
    const yo = await exigir(c, 'donador');
    await c.db.prepare('DELETE FROM usuarios WHERE id = ?').bind(yo.id).run();
    return json({});
  },
  'POST enlace/ver': async (c) => {
    const { correo, nombre } = await usuarioDelEnlace(c, c.datos.token);
    return json({ correo, nombre });
  },
  'POST enlace/usar': async (c) => {
    const prueba = leerPrueba(c.datos.prueba);
    const usuario = await usuarioDelEnlace(c, c.datos.token);
    // Borrar primero: si dos personas usan el enlace a la vez, solo una lo logra.
    const usado = await c.db.prepare('DELETE FROM enlaces WHERE token = ?').bind(await huella(c.datos.token)).run();
    if (!usado.meta.changes) throw new Falla(404, 'Este enlace ya se usó.');
    const sal = azar();
    await c.db.batch([
      c.db.prepare('UPDATE usuarios SET sal = ?, clave = ? WHERE id = ?').bind(sal, await huella(sal + prueba), usuario.id),
      c.db.prepare('DELETE FROM sesiones WHERE usuario = ?').bind(usuario.id),
    ]);
    return abrirSesion(c, usuario);
  },

  /* Editar la página: administradores y staff */
  'PUT textos': async (c) => {
    const yo = await exigir(c, 'admin', 'staff');
    const cambios = Object.entries(c.datos.textos || {});
    if (!cambios.length || cambios.length > 300) throw new Falla(400, 'No hay cambios para publicar.');
    await c.db.batch([
      ...cambios.map(([clave, valor]) => (valor === null
        ? c.db.prepare('DELETE FROM textos WHERE clave = ?').bind(leerClave(clave))
        : c.db.prepare('INSERT INTO textos (clave, valor) VALUES (?, ?) ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor')
          .bind(leerClave(clave), texto(valor, 'texto', 5000)))),
      anotar(c, yo, `textos: ${cambios.map(([k]) => k).join(', ')}`),
    ]);
    return json({});
  },
  'PUT fotos/:id': async (c) => {
    const yo = await exigir(c, 'admin', 'staff');
    const clave = leerClave(c.id);
    const { src, ancho, alto } = c.datos;
    if (typeof src !== 'string' || src.length > 1000000 || !src.startsWith('data:image/jpeg;base64,')) throw new Falla(400, 'Esa foto no se puede usar.');
    if (![ancho, alto].every((n) => Number.isInteger(n) && n > 0 && n <= 5000)) throw new Falla(400, 'Esa foto no se puede usar.');
    if (c.datos.permiso !== true) throw new Falla(400, 'Confirma que hay autorización para publicar la foto.');
    const alt = texto(c.datos.alt, 'qué se ve en la foto', 500);
    const id = crypto.randomUUID();
    await c.db.batch([
      c.db.prepare('INSERT OR REPLACE INTO fotos (clave, id, alt, ancho, alto, datos) VALUES (?, ?, ?, ?, ?, ?)').bind(clave, id, alt, ancho, alto, src),
      anotar(c, yo, `foto: ${clave}, con autorización confirmada`),
    ]);
    return json({ id, alt, ancho, alto });
  },
  'DELETE fotos/:id': async (c) => {
    const yo = await exigir(c, 'admin', 'staff');
    await c.db.batch([
      c.db.prepare('DELETE FROM fotos WHERE clave = ?').bind(leerClave(c.id)),
      anotar(c, yo, `foto original: ${c.id}`),
    ]);
    return json({});
  },

  /* Manejar cuentas: solo administradores */
  'GET usuarios': async (c) => {
    await exigir(c, 'admin');
    const { results } = await c.db.prepare(
      'SELECT id, correo, nombre, rol, activo, clave IS NOT NULL AS listo FROM usuarios ORDER BY rol, nombre LIMIT 500',
    ).all();
    return json({ usuarios: results });
  },
  'POST usuarios': async (c) => {
    const yo = await exigir(c, 'admin');
    const id = crypto.randomUUID();
    const correo = leerCorreo(c.datos.correo);
    const rol = leerRol(c.datos.rol);
    const hecho = await c.db.prepare(
      'INSERT INTO usuarios (id, correo, nombre, rol, creado) VALUES (?, ?, ?, ?, ?) ON CONFLICT DO NOTHING',
    ).bind(id, correo, texto(c.datos.nombre, 'nombre', 100), rol, ahora()).run();
    if (!hecho.meta.changes) throw new Falla(409, 'Ese correo ya tiene una cuenta.');
    await anotar(c, yo, `cuenta nueva: ${id}, ${rol}`).run();
    return json({ id, enlace: await crearEnlace(c, id) });
  },
  'POST usuarios/:id/enlace': async (c) => {
    const yo = await exigir(c, 'admin');
    const usuario = await otroUsuario(c, yo);
    await anotar(c, yo, `enlace de acceso: ${usuario.id}`).run();
    return json({ enlace: await crearEnlace(c, usuario.id) });
  },
  'PATCH usuarios/:id': async (c) => {
    const yo = await exigir(c, 'admin');
    const usuario = await otroUsuario(c, yo);
    const rol = leerRol(c.datos.rol);
    const activo = c.datos.activo ? 1 : 0;
    await c.db.batch([
      c.db.prepare('UPDATE usuarios SET rol = ?, activo = ? WHERE id = ?').bind(rol, activo, usuario.id),
      ...(activo ? [] : [
        c.db.prepare('DELETE FROM sesiones WHERE usuario = ?').bind(usuario.id),
        c.db.prepare('DELETE FROM enlaces WHERE usuario = ?').bind(usuario.id),
      ]),
      anotar(c, yo, `cuenta: ${usuario.id}, ${rol}, ${activo ? 'activa' : 'desactivada'}`),
    ]);
    return json({});
  },
};

const buscarRuta = (metodo, camino) => {
  const directa = RUTAS[`${metodo} ${camino}`];
  if (directa) return { ruta: directa };
  const [grupo, id, ...resto] = camino.split('/');
  const ruta = id && RUTAS[`${metodo} ${[grupo, ':id', ...resto].join('/')}`];
  return ruta ? { ruta, id } : null;
};

export default {
  async fetch(peticion, env) {
    const url = new URL(peticion.url);
    try {
      const encontrada = url.pathname.startsWith('/api/') && buscarRuta(peticion.method, url.pathname.slice(5));
      if (!encontrada) throw new Falla(404, 'No encontrado.');
      let datos = {};
      if (peticion.method !== 'GET') {
        // Solo la propia página puede enviar cambios.
        if (peticion.headers.get('Origin') !== url.origin) throw new Falla(403, 'Petición rechazada.');
        if (Number(peticion.headers.get('Content-Length')) > 1100000) throw new Falla(413, 'Eso pesa demasiado.');
        datos = await peticion.json().catch(() => null);
        if (!datos || typeof datos !== 'object') throw new Falla(400, 'No se entendió la petición.');
      }
      return await encontrada.ruta({ peticion, env, url, datos, db: env.DB, id: encontrada.id });
    } catch (e) {
      if (e instanceof Falla) return json({ error: e.message }, e.estado);
      console.error(e);
      return json({ error: 'Algo falló de nuestro lado. Vuelve a probar en un momento.' }, 500);
    }
  },
};
