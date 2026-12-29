# Fundación Maktub

Página web de la Fundación Maktub (Cali, Colombia). Es un sitio estático, sin instalación ni compilación.

- `index.html`: contenido
- `css/tokens.css`: colores, letras y espacios. La paleta son tonos de tierra tomados de fotos de Kakuma. Cambiar aquí un color lo cambia en todo el sitio, menos en las ilustraciones.
- `css/estilos.css`: diseño de cada sección
- `js/sitio.js`: menú del celular y botón para copiar el correo
- `assets/`: ilustraciones originales, franja de cuentas y letras (licencia SIL OFL)

Para verla en el computador: `python3 -m http.server` y abrir `http://localhost:8000`.

## Antes de publicar la versión final

- [ ] Foto y mensaje de la fundadora
- [ ] NIT y texto del pie de página, cuando la entidad esté registrada
- [ ] Canales oficiales de donación
- [ ] Teléfono, dirección pública y redes sociales, si se quieren mostrar
- [ ] Política de tratamiento de datos personales
- [ ] Quitar la barra de borrador (`.borrador`) y la etiqueta `robots` de `index.html`

No subir a este repositorio documentos con datos personales, como el acta de constitución.
