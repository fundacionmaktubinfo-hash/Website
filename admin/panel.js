import { pedir } from '../js/api.js';

const $ = (id) => document.getElementById(id);

const SECCIONES = {
  inicio: 'Portada',
  'quienes-somos': 'Quiénes somos',
  valores: 'Valores',
  'que-hacemos': 'Qué hacemos',
  proyecto: 'Proyecto',
  transparencia: 'Transparencia',
  ayudar: 'Cómo ayudar',
};
const ETIQUETAS = { H1: 'Título', H2: 'Título', H3: 'Subtítulo', B: 'Subtítulo', A: 'Texto del botón o enlace', DD: 'Cifra', DT: 'Qué mide la cifra', STRONG: 'Etiqueta', FIGCAPTION: 'Pie de foto' };
const FOTOS = { fundadora: 'Foto de la fundadora', proyecto: 'Imagen principal del proyecto', grupo: 'Foto 1', dromedario: 'Foto 2', cerro: 'Foto 3', manillas: 'Foto 4' };
const ROLES = { admin: 'Administrador', staff: 'Staff', donador: 'Donador' };

pedir('GET', 'yo').then(({ usuario }) => {
  if (!usuario || usuario.rol === 'donador') { location.replace('../cuenta/'); return null; }
  return abrirPanel(usuario);
}).catch((e) => {
  console.error(e);
  $('panel').hidden = true;
  $('cargando').hidden = false;
  $('error').textContent = e.message;
});

let contenido = { textos: {}, fotos: {} };
const textosNuevos = new Map(); // clave → texto, o null para volver al original
const fotosNuevas = new Map();  // clave → { src, alt, ancho, alto, permiso } o null
let pagina;

const hayCambios = () => textosNuevos.size + fotosNuevas.size > 0;
const avisar = (texto) => {
  const n = textosNuevos.size + fotosNuevas.size;
  $('publicar').disabled = n === 0;
  $('aviso').textContent = texto || (n === 0 ? 'Sin cambios por publicar.' : n === 1 ? '1 cambio por publicar.' : `${n} cambios por publicar.`);
};
window.addEventListener('beforeunload', (e) => { if (hayCambios()) e.preventDefault(); });

async function abrirPanel(usuario) {
  $('yo').textContent = `${usuario.nombre}, ${ROLES[usuario.rol].toLowerCase()}`;
  $('ver-personas').hidden = usuario.rol !== 'admin';
  const previa = $('previa');
  const cargada = new Promise((ok) => previa.addEventListener('load', ok, { once: true }));
  previa.src = '../?panel';
  $('cargando').hidden = true;
  $('panel').hidden = false;
  await cargada;
  pagina = previa.contentWindow;
  contenido = await pagina.MaktubContenido.leerContenido();
  dibujarCampos();
  pagina.MaktubContenido.ponerTextos(pagina.document, contenido.textos);
  await pagina.MaktubContenido.ponerFotos(pagina.document, contenido.fotos);
  for (const [clave, campo] of camposFoto) campo.mostrar(pagina.document.querySelector(`[data-foto="${clave}"]`));

  // Tocar un texto de la vista previa lleva a su campo.
  pagina.document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-texto], [data-foto]');
    if (e.target.closest('a')) e.preventDefault();
    if (!el) return;
    const campo = document.getElementById(el.dataset.texto ? `t-${el.dataset.texto}` : `f-${el.dataset.foto}`);
    if (!campo) return;
    campo.closest('details').open = true;
    ver('editar');
    campo.focus();
    campo.scrollIntoView({ block: 'center' });
  }, true);
}

const crear = (etiqueta, propiedades = {}, ...hijos) => {
  const el = Object.assign(document.createElement(etiqueta), propiedades);
  el.append(...hijos);
  return el;
};
const mostrarEnPrevia = (selector) => pagina.document.querySelector(selector)?.scrollIntoView({ block: 'center', behavior: 'instant' });
const camposFoto = new Map();

function dibujarCampos() {
  const zonas = [...pagina.document.querySelectorAll('main > section, footer.pie')];
  for (const zona of zonas) {
    const elementos = [...zona.querySelectorAll('[data-texto], [data-foto]')];
    if (!elementos.length) continue;
    const detalle = crear('details', { open: zona === zonas[0] }, crear('summary', { textContent: SECCIONES[zona.id] || 'Pie de página' }));
    let grupo = null;
    for (const el of elementos) {
      const nuevoGrupo = el.closest('li, dl > div, .fundadora, figure');
      const campo = el.dataset.texto ? campoTexto(el) : campoFoto(el);
      if (nuevoGrupo !== grupo) campo.classList.add('bloque');
      grupo = nuevoGrupo;
      detalle.append(campo);
    }
    $('campos').append(detalle);
  }
}

function campoTexto(el) {
  const clave = el.dataset.texto;
  const pendiente = el.classList.contains('pendiente');
  const original = pendiente ? '' : el.textContent;
  const publicado = contenido.textos[clave];
  const id = `t-${clave}`;
  const area = crear('textarea', { id, rows: 1, value: publicado ?? original });
  const volver = crear('button', { type: 'button', className: 'enlace', textContent: 'Volver al texto original', hidden: publicado == null });

  const cambiar = () => {
    const texto = area.value.trim();
    // Vacío o igual al original significa "usar el original".
    const valor = texto === '' || texto === original ? null : texto;
    if (valor === (contenido.textos[clave] ?? null)) textosNuevos.delete(clave);
    else textosNuevos.set(clave, valor);
    volver.hidden = valor == null;
    pagina.MaktubContenido.ponerTexto(pagina.document.querySelector(`[data-texto="${clave}"]`), valor);
    avisar();
  };
  area.addEventListener('input', cambiar);
  area.addEventListener('focus', () => mostrarEnPrevia(`[data-texto="${clave}"]`));
  area.addEventListener('blur', () => { if (!area.value.trim()) area.value = original; });
  volver.addEventListener('click', () => { area.value = original; cambiar(); area.focus(); });

  const nombre = pendiente ? 'Mensaje de la fundadora' : ETIQUETAS[el.tagName] || 'Texto';
  return crear('div', { className: 'campo' }, crear('label', { htmlFor: id, textContent: nombre }), area, volver);
}

function campoFoto(el) {
  const clave = el.dataset.foto;
  const id = `f-${clave}`;
  const publicada = contenido.fotos[clave];
  const muestra = crear('img', { alt: '' });
  const archivo = crear('input', { id, type: 'file', accept: 'image/*' });
  const alt = crear('input', { id: `${id}-alt`, type: 'text' });
  const permiso = crear('input', { type: 'checkbox' });
  const extra = crear('div', { className: 'campo', hidden: true },
    crear('label', { htmlFor: alt.id, textContent: 'Qué se ve en la foto' }),
    crear('p', { textContent: 'Lo escuchan las personas ciegas que visitan la página.' }),
    alt,
    crear('label', { className: 'permiso' }, permiso, 'Tengo autorización para publicar esta foto. Si aparecen personas, dieron su consentimiento; si son menores, lo dio su familia o tutor.'));
  const falla = crear('p', { className: 'falla', hidden: true });
  falla.setAttribute('role', 'alert');
  const volver = crear('button', { type: 'button', className: 'enlace', textContent: 'Volver a la foto original', hidden: !publicada });

  const mostrar = (actual) => {
    muestra.src = actual.src;
  };
  mostrar(el);
  camposFoto.set(clave, { mostrar, extra, volver });

  const aplicar = (foto) => {
    pagina.MaktubContenido.ponerFoto(pagina.document, clave, foto);
    mostrar(pagina.document.querySelector(`[data-foto="${clave}"]`));
    avisar();
  };
  archivo.addEventListener('change', async () => {
    if (!archivo.files[0]) return;
    falla.hidden = true;
    try {
      const foto = await reducir(archivo.files[0]);
      alt.value = '';
      permiso.checked = false;
      fotosNuevas.set(clave, { ...foto, alt: '', permiso: false });
      extra.hidden = false;
      volver.hidden = false;
      aplicar(fotosNuevas.get(clave));
      mostrarEnPrevia(`[data-foto="${clave}"]`);
    } catch (e) {
      console.error(e);
      falla.textContent = 'No se pudo leer esa foto. Prueba con una en formato JPG o PNG.';
      falla.hidden = false;
    }
    archivo.value = '';
  });
  const anotar = () => {
    const foto = fotosNuevas.get(clave);
    if (foto) { foto.alt = alt.value.trim(); foto.permiso = permiso.checked; avisar(); }
  };
  alt.addEventListener('input', anotar);
  permiso.addEventListener('change', anotar);
  volver.addEventListener('click', () => {
    if (contenido.fotos[clave]) fotosNuevas.set(clave, null);
    else fotosNuevas.delete(clave);
    extra.hidden = true;
    volver.hidden = true;
    aplicar(null);
  });

  return crear('div', { className: 'campo' },
    crear('label', { htmlFor: id, textContent: FOTOS[clave] || 'Foto' }), muestra, archivo, extra, falla, volver);
}

// Reduce la foto para que cargue rápido. Al redibujarla también se borran
// los datos ocultos del archivo, como el lugar donde se tomó.
async function reducir(archivo) {
  const imagen = await createImageBitmap(archivo);
  for (const lado of [1600, 1280, 960]) {
    const escala = Math.min(1, lado / Math.max(imagen.width, imagen.height));
    const lienzo = document.createElement('canvas');
    lienzo.width = Math.round(imagen.width * escala);
    lienzo.height = Math.round(imagen.height * escala);
    const pincel = lienzo.getContext('2d');
    pincel.fillStyle = '#fff';
    pincel.fillRect(0, 0, lienzo.width, lienzo.height);
    pincel.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
    for (const calidad of [0.82, 0.7, 0.55]) {
      const src = lienzo.toDataURL('image/jpeg', calidad);
      if (src.length < 700000) return { src, ancho: lienzo.width, alto: lienzo.height };
    }
  }
  throw new Error('La foto sigue siendo muy pesada');
}

$('publicar').addEventListener('click', async () => {
  for (const [clave, foto] of fotosNuevas) {
    if (!foto || (foto.alt && foto.permiso)) continue;
    const alt = $(`f-${clave}-alt`);
    alt.closest('details').open = true;
    ver('editar');
    avisar('Antes de publicar la foto, describe qué se ve y confirma la autorización.');
    alt.focus();
    alt.scrollIntoView({ block: 'center' });
    return;
  }
  $('publicar').disabled = true;
  $('panel').inert = true;
  $('aviso').textContent = 'Publicando…';
  try {
    for (const [clave, foto] of [...fotosNuevas]) {
      if (foto) contenido.fotos[clave] = await pedir('PUT', `fotos/${clave}`, foto);
      else { await pedir('DELETE', `fotos/${clave}`); delete contenido.fotos[clave]; }
      fotosNuevas.delete(clave);
      camposFoto.get(clave).extra.hidden = true;
    }
    if (textosNuevos.size) {
      await pedir('PUT', 'textos', { textos: Object.fromEntries(textosNuevos) });
      for (const [k, v] of textosNuevos) { if (v == null) delete contenido.textos[k]; else contenido.textos[k] = v; }
      textosNuevos.clear();
    }
    avisar('Publicado. Ya se ve en la página.');
  } catch (e) {
    console.error(e);
    avisar(`No se pudo publicar todo. ${e.message} Tus cambios siguen aquí.`);
  }
  $('panel').inert = false;
});

function ver(cual) {
  for (const b of document.querySelectorAll('[data-ver]')) {
    b.setAttribute('aria-pressed', String(b.dataset.ver === cual));
    $('panel').classList.toggle(`ver-${b.dataset.ver}`, b.dataset.ver === cual);
  }
  if (cual === 'personas') listarPersonas();
}
for (const b of document.querySelectorAll('[data-ver]')) b.addEventListener('click', () => ver(b.dataset.ver));

$('salir').addEventListener('click', async () => {
  if (hayCambios() && !confirm('Tienes cambios sin publicar. ¿Salir y perderlos?')) return;
  try {
    await pedir('POST', 'salir');
    textosNuevos.clear();
    fotosNuevas.clear();
    location.replace('../cuenta/');
  } catch (e) { avisar(e.message); }
});

/* ---------- Personas (solo administradores) ---------- */

const conFalla = async (accion) => {
  $('falla-personas').hidden = true;
  try { await accion(); } catch (e) {
    $('falla-personas').textContent = e.message;
    $('falla-personas').hidden = false;
  }
};

function mostrarEnlace(nombre, enlace) {
  const campo = crear('input', { id: 'enlace-listo', readOnly: true, value: enlace });
  const copiar = crear('button', { type: 'button', className: 'boton', textContent: 'Copiar enlace' });
  copiar.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(enlace); copiar.textContent = 'Copiado'; } catch { campo.select(); }
  });
  $('nuevo-enlace').replaceChildren(
    crear('label', { htmlFor: campo.id, textContent: `Enlace para ${nombre}` }),
    crear('p', { textContent: 'Envíaselo solo a esa persona. Con él crea su contraseña. Sirve una vez, durante 3 días.' }),
    campo, copiar);
  $('nuevo-enlace').scrollIntoView({ block: 'center' });
}

$('invitar').addEventListener('submit', (e) => {
  e.preventDefault();
  conFalla(async () => {
    const nombre = $('i-nombre').value;
    const { enlace } = await pedir('POST', 'usuarios', { nombre, correo: $('i-correo').value, rol: $('i-rol').value });
    e.target.reset();
    await listarPersonas();
    mostrarEnlace(nombre, enlace);
  });
});

const listarPersonas = () => conFalla(async () => {
  const [{ usuarios }, { usuario: yo }] = await Promise.all([pedir('GET', 'usuarios'), pedir('GET', 'yo')]);
  $('personas').replaceChildren(...usuarios.map((u) => {
    const detalle = !u.activo ? ' (desactivada)' : u.listo ? '' : ' (falta que cree su contraseña)';
    const fila = crear('li', {},
      crear('h3', { textContent: u.nombre + detalle }),
      crear('p', { className: 'persona-correo', textContent: u.correo }));
    if (u.id === yo?.id) {
      fila.append(crear('p', { textContent: `${ROLES[u.rol]}. Esta es tu cuenta.` }));
      return fila;
    }
    const cambiar = (rol, activo) => conFalla(async () => {
      await pedir('PATCH', `usuarios/${u.id}`, { rol, activo });
      await listarPersonas();
    });
    const rol = crear('select', { ariaLabel: `Rol de ${u.nombre}` },
      ...Object.entries(ROLES).map(([value, textContent]) => crear('option', { value, textContent })));
    rol.value = u.rol;
    rol.addEventListener('change', () => cambiar(rol.value, !!u.activo));
    const activar = crear('button', { type: 'button', className: 'enlace', textContent: u.activo ? 'Desactivar cuenta' : 'Activar cuenta' });
    activar.addEventListener('click', () => cambiar(u.rol, !u.activo));
    const acciones = crear('div', { className: 'persona-acciones' }, rol, activar);
    if (u.activo) {
      const enlace = crear('button', { type: 'button', className: 'enlace', textContent: 'Crear enlace de contraseña' });
      enlace.addEventListener('click', () => conFalla(async () => mostrarEnlace(u.nombre, (await pedir('POST', `usuarios/${u.id}/enlace`)).enlace)));
      acciones.append(enlace);
    }
    fila.append(acciones);
    return fila;
  }));
});
