export const TEXTO_PERMISO = 'Tengo autorización para publicar esta foto. Si aparecen personas, dieron su consentimiento; si son menores, lo dio su familia o tutor.';

export const crear = (etiqueta, propiedades = {}, ...hijos) => {
  const el = Object.assign(document.createElement(etiqueta), propiedades);
  el.append(...hijos);
  return el;
};

// Reduce la foto para que cargue rápido y no pase de "tope" caracteres. Al redibujarla
// también se borran los datos ocultos del archivo, como el lugar donde se tomó.
export async function reducir(archivo, lados, tope) {
  const imagen = await createImageBitmap(archivo);
  for (const lado of lados) {
    const escala = Math.min(1, lado / Math.max(imagen.width, imagen.height));
    const lienzo = document.createElement('canvas');
    lienzo.width = Math.max(1, Math.round(imagen.width * escala));
    lienzo.height = Math.max(1, Math.round(imagen.height * escala));
    const pincel = lienzo.getContext('2d');
    pincel.fillStyle = '#fff';
    pincel.fillRect(0, 0, lienzo.width, lienzo.height);
    pincel.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
    for (const calidad of [0.82, 0.7, 0.55]) {
      const src = lienzo.toDataURL('image/jpeg', calidad);
      if (src.length < tope) return { src, ancho: lienzo.width, alto: lienzo.height };
    }
  }
  throw new Error('La foto sigue siendo muy pesada');
}
