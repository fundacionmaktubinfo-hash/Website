# Fundación Maktub

Página web de la Fundación Maktub (Cali, Colombia). Es un sitio estático, sin instalación ni compilación.

- `index.html`: contenido
- `css/tokens.css`: colores, letras y espacios. La paleta son tonos de tierra tomados de fotos de Kakuma. Cambiar aquí un color lo cambia en todo el sitio, menos en las ilustraciones.
- `css/estilos.css`: diseño de cada sección
- `js/sitio.js`: menú del celular y botón para copiar el correo
- `js/contenido.js`: pone en la página los textos y fotos guardados desde el panel
- `js/firebase-config.js`: conexión con Firebase
- `admin/`: login y panel del equipo (`/admin/`)
- `firebase/firestore.rules`: quién puede leer y escribir
- `assets/`: ilustraciones originales, franja de cuentas y letras (licencia SIL OFL)

Para verla en el computador: `python3 -m http.server` y abrir `http://localhost:8000`.

## Panel de administración

`index.html` guarda los textos y fotos originales. Lo que se publica desde el panel vive en Firebase y se muestra encima. Si alguien cambia en `index.html` un texto que ya se editó en el panel, en la página se sigue viendo el del panel.

Para que un elemento nuevo sea editable, agrégale `data-texto="clave"` o `data-foto="clave"` con una clave única, sin puntos. No cambies las claves que ya existen, porque ahí están guardados los cambios.

### Conectarlo por primera vez

En la [consola de Firebase](https://console.firebase.google.com/), con la cuenta de Google de la fundación y el plan gratuito Spark:

1. Crear un proyecto y registrar una app web. Copiar sus datos en `js/firebase-config.js`.
2. Authentication: activar solo "Correo electrónico/contraseña". En la configuración, desactivar el registro de usuarios nuevos.
3. Firestore Database: crear la base de datos `(default)` en modo de producción y publicar el contenido de `firebase/firestore.rules` en la pestaña Reglas.
4. Authentication: agregar el usuario administrador y copiar su UID.
5. Firestore: crear la colección `admins` con un documento vacío cuyo ID sea ese UID.

Para sumar a otra persona se repiten los pasos 4 y 5. Para quitarla, se borra su documento de `admins`.

`admin/firebase.js` es el SDK oficial de Firebase 13.5.1 (`firebase/app`, `firebase/auth` y `firebase/firestore/lite`) empaquetado con esbuild.

## Antes de publicar la versión final

- [ ] Foto y mensaje de la fundadora
- [ ] NIT y texto del pie de página, cuando la entidad esté registrada
- [ ] Canales oficiales de donación
- [ ] Teléfono, dirección pública y redes sociales, si se quieren mostrar
- [ ] Política de tratamiento de datos personales
- [ ] Quitar la barra de borrador (`.borrador`) y la etiqueta `robots` de `index.html`

No subir a este repositorio documentos con datos personales, como el acta de constitución.
