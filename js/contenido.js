/* Pone en la página los textos y fotos que el equipo guardó desde el panel.
   index.html conserva los originales, así que si el servicio falla el sitio se ve igual. */
window.MaktubContenido = (() => {
  const originales = new WeakMap();

  const ponerTexto = (el, valor) => {
    if (!originales.has(el)) originales.set(el, { html: el.innerHTML, clase: el.className });
    const original = originales.get(el);
    if (valor == null) {
      el.innerHTML = original.html;
      el.className = original.clase;
      el.style.whiteSpace = '';
    } else {
      el.textContent = valor;
      el.classList.remove('pendiente');
      el.style.whiteSpace = 'pre-line';
    }
  };

  // foto: { src, alt, ancho, alto }, o null para volver a la original
  const ponerFoto = (doc, clave, foto) => {
    const img = doc.querySelector(`[data-foto="${clave}"]`);
    if (!img) return;
    if (!originales.has(img)) originales.set(img, { src: img.getAttribute('src'), alt: img.alt, ancho: img.getAttribute('width'), alto: img.getAttribute('height') });
    const { src, alt, ancho, alto } = foto || originales.get(img);
    Object.assign(img, { src, alt, width: ancho, height: alto });
  };

  const ponerTextos = (doc, textos) => {
    for (const el of doc.querySelectorAll('[data-texto]')) ponerTexto(el, textos[el.dataset.texto]);
  };

  const leerContenido = async () => {
    const r = await fetch('api/contenido');
    if (!r.ok) throw new Error(`Contenido: ${r.status}`);
    return r.json();
  };
  const leerFoto = async (id) => {
    const r = await fetch(`api/fotos/${id}`);
    if (!r.ok) throw new Error(`Foto: ${r.status}`);
    return r.text();
  };

  const ponerFotos = (doc, fotos) => Promise.allSettled(
    Object.entries(fotos).map(async ([clave, f]) => ponerFoto(doc, clave, { ...f, src: await leerFoto(f.id) })),
  );

  // El panel muestra esta misma página con ?panel y se encarga él de llenarla.
  if (!new URLSearchParams(location.search).has('panel')) {
    const guardado = 'maktub-textos';
    try { ponerTextos(document, JSON.parse(localStorage.getItem(guardado)) || {}); } catch { /* sin copia local */ }
    leerContenido().then(({ textos, fotos }) => {
      ponerTextos(document, textos);
      try { localStorage.setItem(guardado, JSON.stringify(textos)); } catch { /* sin espacio */ }
      return ponerFotos(document, fotos);
    }).catch((e) => console.warn('Se muestran los textos originales.', e));
  }

  return { ponerTexto, ponerFoto, ponerTextos, ponerFotos, leerContenido };
})();
