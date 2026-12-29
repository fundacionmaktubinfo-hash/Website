import * as fb from './firebase.js';

const $ = (id) => document.getElementById(id);
const config = window.MAKTUB_FIREBASE;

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
const FOTOS = { fundadora: 'Foto de la fundadora', proyecto: 'Imagen principal del proyecto' };
const ERRORES = {
  'auth/invalid-credential': 'El correo o la contraseña no coinciden.',
  'auth/wrong-password': 'El correo o la contraseña no coinciden.',
  'auth/user-not-found': 'El correo o la contraseña no coinciden.',
  'auth/invalid-email': 'Revisa el correo, parece incompleto.',
  'auth/user-disabled': 'Esta cuenta está desactivada.',
  'auth/too-many-requests': 'Hubo muchos intentos. Espera unos minutos y vuelve a probar.',
  'auth/network-request-failed': 'No hay conexión. Revisa tu internet y vuelve a probar.',
};

if (!config?.projectId) {
  $('estado').textContent = 'El panel todavía no está conectado. Falta crear el proyecto de Firebase de la fundación.';
} else {
  iniciar();
}

function iniciar() {
  const app = fb.initializeApp(config);
  const auth = fb.getAuth(app);
  const db = fb.getFirestore(app);
  auth.languageCode = 'es';
  if (config.emulador) {
    fb.connectAuthEmulator(auth, config.emuladorAuth, { disableWarnings: true });
    const [host, puerto] = config.emulador.split(':');
    fb.connectFirestoreEmulator(db, host, Number(puerto));
  }

  const error = (texto) => { $('error').textContent = texto; };
  const explicar = (e) => { console.error(e); error(ERRORES[e.code] || 'No se pudo entrar. Vuelve a probar en un momento.'); };

  $('formulario').addEventListener('submit', async (e) => {
    e.preventDefault();
    error('');
    const boton = e.submitter;
    if (boton) boton.disabled = true;
    try {
      await fb.signInWithEmailAndPassword(auth, $('usuario').value.trim(), $('clave').value);
    } catch (falla) { explicar(falla); }
    if (boton) boton.disabled = false;
  });

  $('olvide').addEventListener('click', async () => {
    error('');
    if (!$('usuario').reportValidity()) return;
    try {
      await fb.sendPasswordResetEmail(auth, $('usuario').value.trim());
      error('Si ese correo tiene cuenta, te llegará un enlace para cambiar la contraseña. Revisa también el spam.');
    } catch (falla) { explicar(falla); }
  });

  $('salir').addEventListener('click', () => {
    if (hayCambios() && !confirm('Tienes cambios sin publicar. ¿Salir y perderlos?')) return;
    textosNuevos.clear();
    fotosNuevas.clear();
    fb.signOut(auth);
  });

  let abierto = false;
  fb.onAuthStateChanged(auth, async (usuario) => {
    if (!usuario) {
      if (abierto) { location.reload(); return; }
      $('estado').textContent = 'Entra para cambiar los textos y las fotos de la página.';
      $('formulario').hidden = false;
      return;
    }
    // Esto solo decide qué pantalla mostrar. Quien protege los datos es firestore.rules.
    try {
      const permiso = await fb.getDoc(fb.doc(db, 'admins', usuario.uid));
      if (!permiso.exists()) {
        await fb.signOut(auth);
        error('Tu cuenta existe, pero no tiene permiso para editar la página.');
        return;
      }
      abierto = true;
      await abrirPanel();
    } catch (falla) {
      console.error(falla);
      $('estado').textContent = '';
      error('No se pudo abrir el panel. Revisa tu internet y recarga la página.');
    }
  });

  /* ---------- Panel ---------- */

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

  async function abrirPanel() {
    const previa = $('previa');
    const cargada = new Promise((ok) => previa.addEventListener('load', ok, { once: true }));
    previa.src = '../index.html?panel';
    $('entrar').hidden = true;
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
      muestra.hidden = actual?.tagName !== 'IMG';
      if (!muestra.hidden) muestra.src = actual.src;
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
    const sitio = fb.doc(db, 'contenido', 'sitio');
    try {
      // Cada foto va en su propio envío para no pasar el tamaño máximo.
      for (const [clave, foto] of [...fotosNuevas]) {
        const lote = fb.writeBatch(db);
        const anterior = contenido.fotos[clave];
        let datos = null;
        if (foto) {
          const id = crypto.randomUUID();
          datos = { id, alt: foto.alt, ancho: foto.ancho, alto: foto.alto };
          lote.set(fb.doc(db, 'fotos', id), { datos: foto.src });
        }
        lote.set(sitio, { fotos: { [clave]: datos || fb.deleteField() }, actualizado: fb.serverTimestamp() }, { merge: true });
        if (anterior) lote.delete(fb.doc(db, 'fotos', anterior.id));
        await lote.commit();
        if (datos) contenido.fotos[clave] = datos; else delete contenido.fotos[clave];
        fotosNuevas.delete(clave);
        camposFoto.get(clave).extra.hidden = true;
      }
      if (textosNuevos.size) {
        const lote = fb.writeBatch(db);
        const textos = Object.fromEntries([...textosNuevos].map(([k, v]) => [k, v ?? fb.deleteField()]));
        lote.set(sitio, { textos, actualizado: fb.serverTimestamp() }, { merge: true });
        await lote.commit();
        for (const [k, v] of textosNuevos) { if (v == null) delete contenido.textos[k]; else contenido.textos[k] = v; }
        textosNuevos.clear();
      }
      avisar('Publicado. Ya se ve en la página.');
    } catch (e) {
      console.error(e);
      avisar(e.code === 'permission-denied'
        ? 'Tu cuenta no tiene permiso para publicar.'
        : 'No se pudo publicar todo. Tus cambios siguen aquí: revisa tu internet y vuelve a intentar.');
    }
    $('panel').inert = false;
  });

  function ver(cual) {
    $('panel').classList.toggle('con-previa', cual === 'previa');
    for (const b of document.querySelectorAll('[data-ver]')) b.setAttribute('aria-pressed', String(b.dataset.ver === cual));
  }
  for (const b of document.querySelectorAll('[data-ver]')) b.addEventListener('click', () => ver(b.dataset.ver));
}
