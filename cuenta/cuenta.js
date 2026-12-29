import { pedir, derivar } from '../js/api.js';

const $ = (id) => document.getElementById(id);
const VISTAS = ['entrar', 'registro', 'nueva', 'perfil'];

const mostrar = (vista, titulo, estado) => {
  for (const v of VISTAS) $(v).hidden = v !== vista;
  $('titulo').textContent = titulo;
  $('estado').textContent = estado;
  $('error').textContent = '';
};
const verEntrar = () => mostrar('entrar', 'Entrar', 'Para el equipo y las personas donadoras de la Fundación.');

const abrir = (usuario) => {
  // Quien edita la página va directo al panel. El servidor vuelve a revisar el permiso.
  if (usuario.rol !== 'donador' && !location.search.includes('perfil')) { location.replace('../admin/'); return; }
  verPerfil(usuario);
};
const verPerfil = (usuario) => {
  mostrar('perfil', `Hola, ${usuario.nombre}`, usuario.rol === 'donador'
    ? 'Todavía no recibimos donaciones. Cuando abramos los canales oficiales, los verás aquí.'
    : 'Estos son los datos de tu cuenta.');
  $('p-nombre').value = usuario.nombre;
  $('p-correo').textContent = `Tu correo es ${usuario.correo}.`;
  $('ir-panel').hidden = usuario.rol === 'donador';
  $('borrar').hidden = usuario.rol !== 'donador';
  $('confirmar').hidden = true;
};

// Evita envíos dobles y muestra las fallas en un solo lugar.
const hacer = async (boton, accion) => {
  $('error').textContent = '';
  if (boton) boton.disabled = true;
  try { await accion(); } catch (e) { $('error').textContent = e.message; }
  if (boton) boton.disabled = false;
};
const alEnviar = (id, accion) => $(id).addEventListener('submit', (e) => {
  e.preventDefault();
  hacer(e.submitter, accion);
});

alEnviar('entrar', async () => {
  const correo = $('correo').value;
  abrir(await pedir('POST', 'entrar', { correo, prueba: await derivar(correo, $('clave').value) }));
});
alEnviar('registro', async () => {
  const correo = $('r-correo').value;
  const prueba = await derivar(correo, $('r-clave').value);
  abrir(await pedir('POST', 'registro', { correo, prueba, nombre: $('r-nombre').value, acepta: $('r-acepta').checked }));
});
alEnviar('datos', async () => {
  verPerfil(await pedir('PATCH', 'yo', { nombre: $('p-nombre').value }));
  $('estado').textContent = 'Nombre guardado.';
});
$('ir-registro').addEventListener('click', () => mostrar('registro', 'Crear cuenta', 'Tu cuenta de donador guarda tus datos para cuando abramos las donaciones.'));
$('ir-entrar').addEventListener('click', verEntrar);
$('salir').addEventListener('click', (e) => hacer(e.target, async () => { await pedir('POST', 'salir'); location.reload(); }));
$('borrar').addEventListener('click', () => { $('confirmar').hidden = false; $('borrar-si').focus(); });
$('borrar-si').addEventListener('click', (e) => hacer(e.target, async () => { await pedir('DELETE', 'yo'); location.reload(); }));

const iniciar = async () => {
  const token = location.hash.match(/^#enlace=([0-9a-f]{64})$/)?.[1];
  if (token) {
    history.replaceState(null, '', location.pathname); // que el enlace no quede en el historial
    const { correo, nombre } = await pedir('POST', 'enlace/ver', { token });
    mostrar('nueva', `Hola, ${nombre}`, `Crea la contraseña para entrar con ${correo}.`);
    $('n-correo').value = correo;
    alEnviar('nueva', async () => {
      if ($('n-clave').value !== $('n-otra').value) throw new Error('Las dos contraseñas no son iguales.');
      abrir(await pedir('POST', 'enlace/usar', { token, prueba: await derivar(correo, $('n-clave').value) }));
    });
    return;
  }
  const { usuario, registro } = await pedir('GET', 'yo');
  $('ir-registro').hidden = !registro;
  if (usuario) abrir(usuario); else verEntrar();
};
iniciar().catch((e) => { $('estado').textContent = ''; $('error').textContent = e.message; });
