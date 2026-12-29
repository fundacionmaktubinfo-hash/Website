/* Galería: trae las fotos del panel y las abre en grande. Sin servidor quedan las del HTML. */
window.MaktubGaleria = (() => {
  const zona = document.querySelector('[data-galeria]');
  const completa = zona.dataset.galeria === 'completa';
  const raiz = completa ? '../' : '';

  const crear = (etiqueta, propiedades = {}, ...hijos) => {
    const el = Object.assign(document.createElement(etiqueta), propiedades);
    el.append(...hijos);
    return el;
  };
  const direccion = (f, tamano) => raiz + (f.ruta || `api/galeria/${f.id}/${tamano}`);

  const foto = (f) => {
    const img = crear('img', { loading: 'lazy', alt: f.alt, width: f.ancho, height: f.alto });
    img.src = direccion(f, 'mini');
    const li = crear('li', {}, crear('a', { href: direccion(f, 'grande') }, img));
    if (f.pie) li.append(crear('p', { textContent: f.pie }));
    li.style.setProperty('--r', f.ancho / f.alto);
    return li;
  };

  const grupo = (id, nombre, descripcion, fotos) => {
    const seccion = crear('section', { className: 'grupo-fotos', id: `proyecto-${id}` }, crear('h2', { textContent: nombre, id: `p-${id}` }));
    seccion.setAttribute('aria-labelledby', `p-${id}`);
    if (descripcion) seccion.append(crear('p', { textContent: descripcion }));
    seccion.append(crear('ul', { className: 'galeria' }, ...fotos.map(foto)));
    return seccion;
  };

  const dibujar = ({ proyectos, fotos }) => {
    if (!completa) {
      document.getElementById('galeria').hidden = !fotos.length;
      zona.replaceChildren(...fotos.slice(0, 4).map(foto));
      return;
    }
    const grupos = proyectos.map((p) => ({ ...p, fotos: fotos.filter((f) => f.proyecto === p.id) }));
    const sueltas = fotos.filter((f) => !f.proyecto);
    if (sueltas.length) grupos.push({ id: 'otras', nombre: grupos.some((g) => g.fotos.length) ? 'Más momentos' : 'Nuestras fotos', fotos: sueltas });
    const llenos = grupos.filter((g) => g.fotos.length);
    const partes = llenos.map((g) => grupo(g.id, g.nombre, g.descripcion, g.fotos));
    if (llenos.length > 1) {
      const indice = crear('nav', { className: 'proyectos-indice' }, ...llenos.map((g) => crear('a', { href: `#proyecto-${g.id}`, textContent: g.nombre })));
      indice.setAttribute('aria-label', 'Proyectos de la galería');
      partes.unshift(indice);
    }
    zona.replaceChildren(...(partes.length ? partes : [crear('p', { textContent: 'Pronto compartiremos nuestras fotos aquí.' })]));
  };

  /* Visor */
  const boton = (texto) => crear('button', { type: 'button', className: 'boton claro', textContent: texto });
  const imagen = crear('img');
  const pie = crear('p');
  const cuenta = crear('span');
  const cerrar = boton('Cerrar');
  const anterior = boton('Anterior');
  const siguiente = boton('Siguiente');
  const visor = crear('dialog', { className: 'visor' }, crear('div', {}, cuenta, cerrar), imagen, crear('div', {}, anterior, pie, siguiente));
  visor.setAttribute('aria-label', 'Foto en grande');
  pie.setAttribute('aria-live', 'polite');
  document.body.append(visor);
  let lista = [];
  let actual = 0;

  const mostrar = (n) => {
    actual = (n + lista.length) % lista.length;
    const enlace = lista[actual];
    const mini = enlace.querySelector('img');
    imagen.src = enlace.href;
    imagen.alt = mini.alt;
    pie.textContent = enlace.parentElement.querySelector('p')?.textContent || mini.alt;
    cuenta.textContent = `Foto ${actual + 1} de ${lista.length}`;
  };
  zona.addEventListener('click', (e) => {
    const enlace = e.target.closest('.galeria a');
    if (!enlace || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    lista = [...zona.querySelectorAll('.galeria a')];
    anterior.hidden = siguiente.hidden = lista.length < 2;
    mostrar(lista.indexOf(enlace));
    visor.showModal();
  });
  cerrar.addEventListener('click', () => visor.close());
  anterior.addEventListener('click', () => mostrar(actual - 1));
  siguiente.addEventListener('click', () => mostrar(actual + 1));
  visor.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') mostrar(actual - 1);
    if (e.key === 'ArrowRight') mostrar(actual + 1);
  });
  visor.addEventListener('close', () => lista[actual]?.focus());

  const cargar = async () => {
    try {
      const r = await fetch(`${raiz}api/galeria`);
      if (!r.ok) throw new Error(`Galería: ${r.status}`);
      dibujar(await r.json());
    } catch (e) { console.warn('Se muestran las fotos originales.', e); }
  };
  cargar();
  return { cargar };
})();
