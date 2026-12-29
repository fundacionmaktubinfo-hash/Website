# Fundación Maktub

Página web de la Fundación Maktub (Cali, Colombia). Es un sitio estático, sin instalación ni compilación.

- `index.html`: contenido
- `css/tokens.css`: colores, letras y espacios. La paleta son tonos de tierra tomados de fotos de Kakuma. Cambiar aquí un color lo cambia en todo el sitio, menos en las ilustraciones.
- `css/estilos.css`: diseño de cada sección
- `js/sitio.js`: menú del celular y botón para copiar el correo
- `js/contenido.js`: pone en la página los textos y fotos guardados desde el panel
- `js/api.js`: llamadas al servidor
- `galeria/` y `js/galeria.js`: galería pública, agrupada por proyecto
- `cuenta/`: entrar, crear contraseña y perfil
- `admin/`: panel para editar la página y manejar cuentas
- `servidor/`: API, base de datos y permisos (Cloudflare Workers y D1)
- `assets/`: imágenes creadas para la fundación (`abrazo-*.webp`, `sala.webp`), imagen para compartir en redes (`compartir.jpg`), franja de cuentas y letras (licencia SIL OFL). Las dos imágenes son escenas en 3D, no fotos: las personas no existen. Las figuras se hicieron con datos de MakeHuman (resultados bajo CC0).
- `sitemap.xml` y `robots.txt`: ayudan a Google a encontrar las páginas

Para verla en el computador: `python3 -m http.server` y abrir `http://localhost:8000`.

## Panel y cuentas

`index.html` guarda los textos y fotos originales. Lo que se publica desde el panel vive en la base de datos y se muestra encima. Si alguien cambia en `index.html` un texto que ya se editó en el panel, en la página se sigue viendo el del panel. Donde no hay servidor, como en GitHub Pages, la página muestra los originales y no se puede entrar.

| Rol | Puede |
| --- | --- |
| Administrador | Editar textos, fotos y la galería, y manejar cuentas |
| Staff | Editar textos, fotos y la galería |
| Donador | Ver y borrar su propia cuenta |

Para que un elemento nuevo sea editable, agrégale `data-texto="clave"` o `data-foto="clave"` (en un `img`), con una clave única de letras minúsculas, números y `_`. No cambies las claves que ya existen, porque ahí están guardados los cambios.

La galería guarda hasta 750 fotos, porque el plan gratis de D1 da 500 MB por base de datos. Para tener más hay que pasar las fotos a R2, que pide un método de pago. Las cuatro fotos iniciales están también en el HTML, como respaldo donde no hay servidor.

Las cuentas nuevas y los cambios de contraseña usan un enlace de un solo uso, que el administrador copia del panel y comparte. El registro de donadores está apagado: se enciende con `REGISTRO_DONADORES` en `wrangler.jsonc`, cuando exista la política de tratamiento de datos.

### Publicarlo en Cloudflare por primera vez

1. `npm install` y `npx wrangler login`.
2. `npx wrangler d1 create maktub` y copiar el `database_id` en `wrangler.jsonc`.
3. `npm run base` para crear las tablas.
4. `npm run publicar`.
5. `npm run admin -- correo "Nombre" https://direccion-del-sitio` crea el primer administrador e imprime su enlace.

Para probar en el computador: `npm run base-local` y `npm run dev`.

## Antes de publicar la versión final

- [ ] Mensaje de la fundadora
- [ ] NIT y texto del pie de página, cuando la entidad esté registrada
- [ ] Canales oficiales de donación
- [ ] Teléfono, dirección pública y redes sociales, si se quieren mostrar
- [ ] Política de tratamiento de datos personales
- [ ] Quitar la barra de borrador (`.borrador`) de `index.html` y la etiqueta `robots` de `index.html` y `galeria/index.html`. Mientras esté, Google no muestra el sitio.
- [ ] Con el dominio definitivo, cambiar la dirección en las etiquetas `canonical` y `og:` de `index.html` y `galeria/index.html`, en los datos JSON-LD, en `sitemap.xml` y en `robots.txt`. Luego registrar el sitio en Google Search Console.
- [ ] Revisión de la misión y la visión por parte de Maria Camila

No subir a este repositorio documentos con datos personales, como el acta de constitución.
