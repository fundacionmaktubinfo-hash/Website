import { pedir } from '../js/api.js';
import { crear, reducir } from './util.js';

const $ = (id) => document.getElementById(id);
const MAXIMO = 20;

/* Pestaña Galería. "alCambiar" se llama cuando cambia lo publicado. */
export function iniciarGaleria(alCambiar) {
  let proyectos = [];
  let cola = []; // { fila, foto, alt, pie }
  let ocupado = false;

  const falla = (texto) => { $('g-falla').textContent = texto; $('g-falla').hidden = !texto; if (texto) $('g-falla').scrollIntoView({ block: 'center' }); };
  const intentar = async (accion) => { falla(''); try { await accion(); } catch (e) { console.error(e); falla(e.message); } };

  let numero = 0;
  const campo = (etiqueta, control) => {
    numero += 1;
    control.id = `g-campo-${numero}`;
    return [crear('label', { htmlFor: control.id, textContent: etiqueta }), control];
  };
  const opciones = (elegido) => [
    crear('option', { value: '', textContent: 'Sin proyecto' }),
    ...proyectos.map((p) => crear('option', { value: p.id, textContent: p.nombre, selected: p.id === elegido })),
  ];
  // Pide confirmar en el mismo lugar, sin ventanas emergentes.
  const botonBorrar = (texto, pregunta, accion) => {
    const zona = crear('div', { className: 'persona-acciones' });
    const inicio = () => {
      const b = crear('button', { type: 'button', className: 'enlace', textContent: texto });
      b.addEventListener('click', () => {
        const si = crear('button', { type: 'button', className: 'enlace', textContent: 'Sí, borrar' });
        const no = crear('button', { type: 'button', className: 'enlace', textContent: 'No' });
        si.addEventListener('click', () => intentar(async () => { await accion(); await recargar(); }));
        no.addEventListener('click', () => { inicio(); zona.querySelector('button').focus(); });
        zona.replaceChildren(crear('span', { textContent: pregunta }), si, no);
        no.focus();
      });
      zona.replaceChildren(b);
    };
    inicio();
    return zona;
  };
  const botonGuardar = (accion) => {
    const b = crear('button', { type: 'button', className: 'boton', textContent: 'Guardar', disabled: true });
    b.addEventListener('click', () => intentar(async () => {
      b.disabled = true;
      try { await accion(); } catch (e) { b.disabled = false; throw e; }
      b.textContent = 'Guardado';
      alCambiar();
    }));
    return b;
  };
  const alEditar = (fila, boton) => fila.addEventListener('input', () => { boton.disabled = false; boton.textContent = 'Guardar'; });

  /* ---------- Subir ---------- */

  const revisarCola = () => { $('g-final').hidden = cola.length === 0; };
  const quitar = (item) => { cola = cola.filter((x) => x !== item); item.fila.remove(); revisarCola(); };

  $('g-archivos').addEventListener('change', async () => {
    const elegidos = [...$('g-archivos').files];
    $('g-archivos').value = '';
    const archivos = elegidos.slice(0, MAXIMO - cola.length);
    const problemas = elegidos.length > archivos.length ? [`Solo caben ${MAXIMO} fotos a la vez.`] : [];
    $('g-aviso').textContent = 'Preparando las fotos…';
    for (const archivo of archivos) {
      try {
        const foto = await reducir(archivo, [1600, 1280, 960], 500000);
        const { src: mini } = await reducir(archivo, [640, 480, 320], 90000);
        const alt = crear('textarea', { rows: 2, maxLength: 500 });
        const pie = crear('input', { maxLength: 200 });
        const fuera = crear('button', { type: 'button', className: 'enlace', textContent: 'Quitar' });
        const item = { foto: { ...foto, mini }, alt, pie };
        item.fila = crear('li', { className: 'con-foto' }, crear('img', { src: mini, alt: '' }),
          crear('div', {}, ...campo('Qué se ve en la foto (lo escuchan las personas ciegas)', alt), ...campo('Pie de foto (opcional)', pie), fuera));
        fuera.addEventListener('click', () => quitar(item));
        cola.push(item);
        $('g-cola').append(item.fila);
      } catch (e) {
        console.error(e);
        problemas.push(`No se pudo leer ${archivo.name}. Prueba con una foto JPG o PNG.`);
      }
    }
    $('g-permiso').checked = false; // la autorización se confirma para el grupo completo
    $('g-aviso').textContent = '';
    falla(problemas.join(' '));
    revisarCola();
  });

  $('subir').addEventListener('submit', (e) => {
    e.preventDefault();
    if (ocupado || !cola.length) return;
    const vacia = cola.find((x) => !x.alt.value.trim());
    if (vacia) { $('g-aviso').textContent = 'Falta describir qué se ve en esta foto.'; vacia.alt.focus(); return; }
    if (!$('g-permiso').checked) { $('g-aviso').textContent = 'Confirma que hay autorización para publicarlas.'; $('g-permiso').focus(); return; }
    intentar(async () => {
      ocupado = true;
      $('subir').inert = true;
      const total = cola.length;
      const proyecto = $('g-proyecto').value;
      let listas = 0;
      try {
        for (const item of [...cola]) {
          $('g-aviso').textContent = `Subiendo ${listas + 1} de ${total}…`;
          await pedir('POST', 'galeria', { ...item.foto, proyecto, alt: item.alt.value, pie: item.pie.value, permiso: true });
          quitar(item);
          listas += 1;
        }
        $('g-aviso').textContent = total === 1 ? 'Foto publicada.' : `${total} fotos publicadas.`;
        $('g-permiso').checked = false;
      } catch (error) {
        $('g-aviso').textContent = `Se publicaron ${listas} de ${total}. Las demás siguen aquí.`;
        throw error;
      } finally {
        ocupado = false;
        $('subir').inert = false;
        if (listas) await recargar();
      }
    });
  });

  /* ---------- Proyectos y fotos publicadas ---------- */

  $('g-nuevo').addEventListener('submit', (e) => {
    e.preventDefault();
    intentar(async () => {
      const { id } = await pedir('POST', 'proyectos', { nombre: $('g-nombre').value, descripcion: $('g-descripcion').value });
      e.target.reset();
      await recargar();
      $('g-proyecto').value = id;
    });
  });

  const filaProyecto = (p, cuantas) => {
    const nombre = crear('input', { value: p.nombre, maxLength: 100 });
    const descripcion = crear('textarea', { value: p.descripcion, maxLength: 500, rows: 1 });
    const guardar = botonGuardar(async () => {
      await pedir('PATCH', `proyectos/${p.id}`, { nombre: nombre.value, descripcion: descripcion.value });
      await recargar();
    });
    const fila = crear('li', {}, ...campo('Nombre', nombre), ...campo('Descripción', descripcion),
      crear('p', { className: 'ayuda', textContent: cuantas === 1 ? '1 foto' : `${cuantas} fotos` }), guardar,
      botonBorrar('Borrar proyecto', '¿Borrar este proyecto? Sus fotos quedan en la galería, sin proyecto.', () => pedir('DELETE', `proyectos/${p.id}`)));
    alEditar(fila, guardar);
    return fila;
  };

  const filaFoto = (f) => {
    const alt = crear('textarea', { value: f.alt, maxLength: 500, rows: 2 });
    const pie = crear('input', { value: f.pie, maxLength: 200 });
    const proyecto = crear('select', {}, ...opciones(f.proyecto));
    const guardar = botonGuardar(() => pedir('PATCH', `galeria/${f.id}`, { alt: alt.value, pie: pie.value, proyecto: proyecto.value }));
    const img = crear('img', { loading: 'lazy', alt: '' });
    img.src = f.ruta ? `../${f.ruta}` : `../api/galeria/${f.id}/mini`;
    const fila = crear('li', { className: 'con-foto' }, img, crear('div', {},
      ...campo('Qué se ve en la foto', alt), ...campo('Pie de foto', pie), ...campo('Proyecto', proyecto), guardar,
      botonBorrar('Borrar foto', '¿Borrar esta foto de la galería? No se puede deshacer.', () => pedir('DELETE', `galeria/${f.id}`))));
    alEditar(fila, guardar);
    return fila;
  };

  async function recargar(avisar = true) {
    const datos = await pedir('GET', 'galeria');
    proyectos = datos.proyectos;
    const elegido = $('g-proyecto').value;
    $('g-proyecto').replaceChildren(...opciones(elegido || proyectos[0]?.id));
    $('g-proyectos').replaceChildren(...proyectos.map((p) => filaProyecto(p, datos.fotos.filter((f) => f.proyecto === p.id).length)));
    $('g-fotos').replaceChildren(...(datos.fotos.length ? datos.fotos.map(filaFoto) : [crear('li', { textContent: 'Todavía no hay fotos.' })]));
    if (avisar) alCambiar();
  }

  let abierta = false;
  return {
    // Solo la primera vez, para no borrar lo que se esté escribiendo al cambiar de pestaña.
    abrir: () => { if (!abierta) intentar(async () => { await recargar(false); abierta = true; }); },
    pendientes: () => cola.length > 0,
    vaciar: () => { cola = []; },
  };
}
