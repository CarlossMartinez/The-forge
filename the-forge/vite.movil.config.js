import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig, normalizePath } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import FIREBASE from './movil/src/firebase-config.js'

/**
 * La aplicación móvil: las mismas pantallas de src, pero sin servidor propio (ver movil/README.md).
 */
const ruta = (r) => normalizePath(fileURLToPath(new URL(r, import.meta.url)))

// Lo que en la web habla con el servidor, cambiado por su versión para el móvil
const CAMBIOS = {
  [ruta('./src/api.js')]: ruta('./movil/src/api.js'),
  [ruta('./src/context/AuthContext.jsx')]: ruta('./movil/src/AuthContext.jsx'),
  [ruta('./src/components/NavBar/Navbar.jsx')]: ruta('./movil/src/Navbar.jsx'),
  [ruta('./src/components/Ficha/Compartir.jsx')]: ruta('./movil/src/Compartir.jsx'),
}

const sinServidor = {
  name: 'sin-servidor',
  enforce: 'pre',
  async resolveId(origen, desde, opciones) {
    if (!desde || !origen.startsWith('.')) return null
    const real = await this.resolve(origen, desde, { ...opciones, skipSelf: true })
    const cambio = CAMBIOS[real?.id]
    // El que sustituye a otro puede usar el original
    return cambio && cambio !== normalizePath(desde) ? cambio : null
  },
}

// El modo claro u oscuro es el mismo archivo que usa la web
const tema = {
  name: 'tema',
  configureServer(servidor) {
    servidor.middlewares.use('/tema.js', (_, res) => {
      res.setHeader('Content-Type', 'text/javascript')
      res.end(readFileSync(ruta('./public/tema.js')))
    })
  },
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'tema.js', source: readFileSync(ruta('./public/tema.js')) })
  },
}

// No carga ni manda nada fuera, salvo la imagen que cada uno ponga a su personaje y, si hay cuentas, lo que necesita Firebase
const deFirebase = FIREBASE
  ? ` script-src 'self' https://apis.google.com; frame-src https://${FIREBASE.authDomain}; connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com;`
  : ''
const politica = {
  name: 'politica',
  apply: 'build',
  transformIndexHtml: () => [{
    tag: 'meta', injectTo: 'head-prepend',
    attrs: { 'http-equiv': 'Content-Security-Policy', content: `default-src 'self';${deFirebase} img-src 'self' https: data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'none'` },
  }, { tag: 'meta', injectTo: 'head-prepend', attrs: { name: 'referrer', content: 'no-referrer' } }],
}

// El sw.js con la lista de todo lo que hay que guardar. Si cambia cualquier archivo, cambia la versión
const sinConexion = {
  name: 'sin-conexion',
  apply: 'build',
  enforce: 'post',
  generateBundle: {
    order: 'post',
    handler(_, paquete) {
      const huella = createHash('sha256')
      const fijos = readdirSync(ruta('./movil/public'))
      for (const nombre of fijos.toSorted()) huella.update(nombre).update(readFileSync(ruta(`./movil/public/${nombre}`)))
      for (const nombre of Object.keys(paquete).toSorted()) huella.update(nombre).update(paquete[nombre].code ?? paquete[nombre].source)
      const plantilla = readFileSync(ruta('./movil/sw.js'), 'utf8')
      huella.update(plantilla)
      const archivos = [...Object.keys(paquete), ...fijos].map((a) => `./${a}`)
      this.emitFile({
        type: 'asset', fileName: 'sw.js',
        source: plantilla.replace('__VERSION__', huella.digest('hex').slice(0, 12)).replace('__ARCHIVOS__', JSON.stringify(archivos)),
      })
    },
  },
}

export default defineConfig({
  root: ruta('./movil'),
  // Direcciones relativas: funciona igual en la raíz de un dominio o en usuario.github.io/The-forge/
  base: './',
  plugins: [sinServidor, tema, politica, react(), tailwindcss(), sinConexion],
  build: { outDir: ruta('./dist-movil'), emptyOutDir: true, chunkSizeWarningLimit: 1200 },
})
