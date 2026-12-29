/* Llamadas al servidor, para las páginas de cuenta y de panel. */
export async function pedir(metodo, ruta, datos) {
  let r;
  try {
    r = await fetch(new URL(`../api/${ruta}`, import.meta.url), {
      method: metodo,
      ...(metodo !== 'GET' && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(datos || {}) }),
    });
  } catch {
    throw new Error('No hay conexión. Revisa tu internet y vuelve a probar.');
  }
  const respuesta = await r.json().catch(() => null);
  if (!respuesta) throw Object.assign(new Error('El servicio de cuentas todavía no está conectado.'), { estado: r.status });
  if (!r.ok) throw Object.assign(new Error(respuesta.error), { estado: r.status });
  return respuesta;
}

/* La contraseña no sale del navegador. Se envía el resultado de 600.000 vueltas de
   PBKDF2, y el servidor guarda una huella con sal de ese resultado. El plan gratuito de
   Cloudflare da 10 ms por petición, muy poco para hacer ese trabajo en el servidor. */
export async function derivar(correo, clave) {
  const bytes = (t) => new TextEncoder().encode(t);
  const llave = await crypto.subtle.importKey('raw', bytes(clave.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
  const salida = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: bytes(`fundacion-maktub:${correo.trim().toLowerCase()}`), iterations: 600000 }, llave, 256);
  return [...new Uint8Array(salida)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
