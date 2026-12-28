# Entrar con Google

Los pasos 1 a 4 son para la aplicación móvil. El 5 es para la web de Docker, que usa el mismo proyecto. No hay contraseñas propias en ningún sitio: las gestiona Google.

Hasta que los hagas, la aplicación funciona como siempre, sin cuentas. Se hacen una sola vez, en el plan gratuito (Spark), que no pide tarjeta. Los nombres de los menús van en inglés; si tu consola está en español, cambian un poco.

## 1. Crear el proyecto

1. Abre la [consola de Firebase](https://console.firebase.google.com) con tu cuenta de Google y pulsa **Add project** (o **Create a project**).
2. Llámalo, por ejemplo, `the-forge`. Google Analytics no hace falta: puedes desactivarlo.

## 2. Activar Google

1. En el menú, **Security > Authentication**, y pulsa **Get started**.
2. En **Sign-in method**, activa **Google**, elige tu correo como correo de asistencia y guarda. No actives ningún otro.
3. En **Settings > Authorized domains**, añade `carlossmartinez.github.io`, sin `https://` ni nada detrás.

## 3. Crear la base de datos

1. En el menú, **Databases & Storage > Firestore**, y pulsa **Create database**. Si pregunta la edición, **Standard**. Deja el nombre `(default)`.
2. Elige dónde se guarda: `europe-southwest1` es Madrid. **Después no se puede cambiar.**
3. Elige **Production mode** y crea la base de datos.
4. En la pestaña **Rules**, borra lo que haya, pega entero [`firestore.rules`](firestore.rules) y pulsa **Publish**. Sin esto no se guarda nada: son las que hacen que cada persona vea solo lo suyo.

## 4. Conectar la aplicación

1. En la rueda dentada, **Project settings > General**, baja hasta **Your apps** y pulsa el icono web (`</>`).
2. Ponle un nombre y regístrala. No marques Firebase Hosting: la aplicación sigue en GitHub Pages.
3. Del bloque `firebaseConfig` que aparece, copia `apiKey`, `authDomain`, `projectId` y `appId` en [`movil/src/firebase-config.js`](../src/firebase-config.js), como dice su comentario. No son contraseñas y pueden estar en GitHub.
4. Al llegar el cambio a `main`, la aplicación se publica con **Cuenta** en el menú.

## 5. La web de Docker

La web entra con Google por el servidor (`back-forge`), que necesita sus propias claves:

1. Abre los [clientes de Google](https://console.cloud.google.com/auth/clients) y elige arriba el mismo proyecto.
2. Pulsa **Create client**, tipo **Web application**, y llámalo `The Forge web`.
3. En **Authorized redirect URIs**, añade exactamente `http://localhost:8000/api/auth/google/callback`.
4. Al crearlo, copia el identificador y el secreto en `back-forge/.env`. El secreto **sí es una contraseña**: no lo subas a GitHub ni lo mandes por un chat.

   ```
   GOOGLE_CLIENT_ID=…
   GOOGLE_CLIENT_SECRET=…
   GOOGLE_REDIRECT_URI=http://localhost:8000/api/auth/google/callback
   ```
5. Ejecuta `docker compose up -d --build`. Sirve para The Forge y para El Compendio.

Quien ya entraba con GitHub conserva su cuenta y sus personajes si los dos usan el mismo correo.

## Comprobarlo

En la aplicación móvil, entra con Google, espera a que ponga «Todo guardado en tu cuenta» y entra igual en otro móvil. En la consola, los personajes están en **Firestore > Data**, dentro de `usuarios`.

## Cómo funciona

- El móvil sigue siendo donde se guarda todo; la cuenta es una copia que se pone al día a los pocos segundos de cada cambio, al abrir la aplicación y al volver la conexión (`movil/src/sincroniza.js`).
- Si dos dispositivos cambian el mismo personaje sin conexión, se quedan los dos: uno con «(otro dispositivo)» en el nombre.
- Un personaje borrado se borra en todos los dispositivos de la cuenta.
- El plan gratuito permite cada día 50.000 lecturas y 20.000 escrituras. Si se pasa, deja de guardar en la nube hasta el día siguiente, y lo del móvil no se pierde.
- Los correos de Google de quienes entran quedan en tu proyecto de Firebase. Cada persona puede borrar su cuenta y sus personajes desde **Cuenta**.
- Las cuentas de la web con base de datos (Docker) van aparte, aunque también se entre con Google: los personajes no pasan de una a otra.
