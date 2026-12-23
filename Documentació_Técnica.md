# Documentación Técnica - DADOS DE NESUS

## 1. Introducción

### 1.1 Descripción del proyecto

DADOS DE NESUS es una aplicación web orientada a la gestión y creación de personajes para partidas de rol, especialmente inspirada en sistemas como Dungeons & Dragons 5ª Edición.

La aplicación permite a los usuarios autenticarse, gestionar personajes, consultar información relacionada con razas, clases y estadísticas, así como almacenar y recuperar la información necesaria para la creación y mantenimiento de fichas de personaje.

### 1.2 Objetivos

- Centralizar la gestión de personajes de rol.
- Facilitar la creación y edición de fichas.
- Proporcionar autenticación segura mediante GitHub.
- Exponer una API REST para el acceso a los datos.
- Aplicar una arquitectura MVC.

---

# 2. Arquitectura del sistema

## 2.1 Arquitectura general

El proyecto sigue una arquitectura cliente-servidor compuesta por:

- Frontend SPA desarrollado en React.
- Backend API REST desarrollado con Laravel.
- Base de datos PostgreSQL.
- Autenticación mediante Laravel Sanctum y GitHub OAuth.
- Despliegue mediante Docker.

```mermaid
graph TD

A[Usuario] --> B[Frontend React]

B --> C[API Laravel]

C --> D[PostgreSQL]

B --> E[GitHub OAuth]

E --> C
```

---

## 2.2 Tecnologías utilizadas

### Frontend

| Tecnología   | Uso                   |
| ------------ | --------------------- |
| React 19     | Interfaz de usuario   |
| React Router | Navegación            |
| Axios        | Explotacion de la API |
| Vite         | Bundler               |
| Tailwind CSS | Estilos               |
| DaisyUI      | Componentes visuales  |

### Backend

| Tecnología | Uso               |
| ---------- | ----------------- |
| Laravel 13 | API REST          |
| PHP 8.3    | Lenguaje backend  |
| Sanctum    | Autenticación     |
| Socialite  | Login con GitHub  |
| Swagger    | Documentación API |
| Docker     | Contenerización   |

### Base de datos

- PostgreSQL

---

# 3. Arquitectura Backend

## 3.1 Organización

El backend sigue la arquitectura MVC de Laravel.

```text
app/
     Http/
        Controllers/
        Requests/
        Resources/
        Models/
```

### Controllers

Gestionan la lógica de negocio.

Controladores principales:

- AuthController
- userController
- characterController
- statController
- itemController
- FormOptionsController

### Models

Modelos identificados:

- User
- Character
- Stat
- Item
- Race
- Subrace
- Clase
- Subclass
- Background
- Passive
- Spell
- Role
- Manual
- Folder
- Feat

### Resources

Responsables de formatear la información devuelta por la API.

### Requests

Implementan validación de entrada de datis.

---

# 4. Arquitectura Frontend

## 4.1 Organización

```text
src/
├── components/
├── context/
├── pages/
├── assets/
└── api.js
```

## 4.2 Componentes principales

### ProtectedRoute

Protege rutas privadas mediante comprobación de autenticación.

### AuthContext

Gestiona el estado global de autenticación del usuario.

### API Service

Centraliza las peticiones HTTP realizadas mediante Axios.

---

## 4.3 Páginas

### Login

Pantalla de acceso al sistema.

### AuthCallback

Procesa la respuesta del login mediante GitHub OAuth.

### Dashboard

Página principal tras la autenticación.

### CharacterSheet

Visualización y edición de fichas.

---

# 5. Autenticación y seguridad

## 5.1 GitHub OAuth

La autenticación se realiza mediante GitHub utilizando Laravel Socialite.

### Flujo

```mermaid
sequenceDiagram

Usuario->>Frontend: Pulsar Login

Frontend->>Backend: Solicitar OAuth

Backend->>GitHub: Redirección

GitHub->>Backend: Callback OAuth

Backend->>Backend: Crear/actualizar usuario

Backend->>Frontend: Token Sanctum

Frontend->>Frontend: Guardar sesión
```

## 5.2 Laravel Sanctum

Una vez autenticado:

- Se genera un token.
- El token se utiliza para acceder a las rutas protegidas.
- Todas las operaciones de escritura requieren autenticación.

---

# 6. API REST

## 6.1 Usuarios

### Obtener usuarios

```http
GET /api/users
```

### Obtener usuario

```http
GET /api/users/{id}
```

### Crear usuario

```http
POST /api/users
```

### Actualizar usuario

```http
PUT /api/users/{id}
```

### Eliminar usuario

```http
DELETE /api/users/{id}
```

---

## 6.2 Personajes

### Obtener personajes

```http
GET /api/characters
```

### Obtener personaje

```http
GET /api/characters/{id}
```

### Crear personaje

```http
POST /api/characters
```

Un personaje puede combinar contenido de varios manuales: los del propio usuario y los activos de cualquiera.
`manual_codes` (lista, opcional) son los manuales elegidos; se añaden solos los de la raza, clase, subclase, etc.
`manual_code` (opcional) es el manual principal. Al actualizar también se puede enviar `manual_codes`.

### Actualizar personaje

```http
PUT /api/characters/{id}
```

### Subir de nivel

```http
GET /api/characters/{id}/level-up?clase_id=&subclass_id=
POST /api/characters/{id}/level-up
```

El GET devuelve lo que gana el personaje y lo que tiene que elegir; el POST lo aplica. Solo para el dueño o un admin.
Las tablas comunes de D&D 5e (2014) están en `app/Support/Dnd5e.php`. Lo propio de cada clase está en la columna
`progression` de `clases` y `subclasses` (campos y valores por defecto en `Clase::reglas`), y se carga desde
`public/Data/progresion` con `ProgresionSeeder`.

---

## 6.3 Estadísticas

### Obtener estadísticas

```http
GET /api/stats
```

### Obtener estadísticas de personaje

```http
GET /api/stats/character/{id}
```

### Crear estadísticas

```http
POST /api/stats/character/{id}
```

---

## 6.4 Llamadas con información puntual

### Opciones de formularios

```http
GET /api/form-options
```

### Razas

```http
GET /api/races
```

### Subrazas

```http
GET /api/subraces
```

### Clases

```http
GET /api/classes
```

### Subclases

```http
GET /api/subclasses
```

### Trasfondos

```http
GET /api/backgrounds
```

### Manuales

```http
GET /api/manuals
```

---

# 7. Modelo de datos

## Entidades principales

### User

Representa los usuarios registrados.

Campos destacados:

- id
- username
- email
- github_id
- image
- role_id

### Character

Representa un personaje de juego.

Relaciones:

- Pertenece a un usuario.
- Tiene estadísticas.
- Puede poseer objetos.
- Puede disponer de habilidades.

### Stat

Contiene las características del personaje:

- Fuerza
- Destreza
- Constitución
- Inteligencia
- Sabiduría
- Carisma

### Race y Subrace

Gestionan la información racial del personaje.

### Clase y Subclass

Gestionan la progresión y especialización.

---

## 8 Variables de entorno

Backend:

```env
APP_NAME=
APP_URL=

DB_CONNECTION=
DB_HOST=
DB_PORT=
DB_DATABASE=
DB_USERNAME=
DB_PASSWORD=

GITHUB_CLIENT_ID=
GITHUB_CLIENT_SECRET=
```

Frontend:

```env
VITE_API_URL=
```

---

# 9. Consideraciones de diseño

## Patrones utilizados

### MVC

Implementado mediante Laravel.

### SPA

Frontend desacoplado basado en React.

### REST

Comunicación entre cliente y servidor.

### OAuth 2.0

Autenticación mediante GitHub.

---

# 10. Conclusiones

DADOS DE NESUS implementa una solución moderna basada en tecnologías web actuales, utilizando una arquitectura desacoplada React + Laravel, autenticación OAuth mediante GitHub y una API REST escalable. El diseño facilita el mantenimiento, la ampliación de funcionalidades y la futura integración con nuevas herramientas del ecosistema de juegos de rol.

## Creador de personajes completo

### Cómo se calcula la ficha
Ningún número de la ficha se guarda: los calcula `App\Services\FichaCalculada` a partir de lo que tiene el personaje.
Cada raza, subraza, trasfondo, clase, subclase, dote, rasgo u objeto lleva una columna JSON `modificadores` con lo que cambia:

```json
[
  { "tipo": "caracteristica", "objetivo": "DEX", "valor": 2 },
  { "tipo": "recurso", "objetivo": "Ki", "por_nivel": true, "valor": 1, "nivel": 2, "recupera": "corto" },
  { "tipo": "elige", "clave": "habilidades", "titulo": "Habilidades", "que": "habilidad", "cantidad": 2 }
]
```

Los tipos y sus objetivos están en `App\Support\Modificadores`, que también los valida. Lo que elige el jugador se guarda en
`characters.elecciones`. `characters.suma_origen` indica si los bonos de raza se suman solos: en los personajes anteriores a este
cambio está a `false`, porque ya los llevaban sumados a mano.

### Rutas nuevas (con sesión, salvo la compartida)
| Ruta | Para qué |
|---|---|
| `GET /creacion`, `GET /creacion/clase` | Opciones y conjuros para el asistente |
| `POST /creacion/ficha` | Vista previa de la ficha de nivel 1, sin guardar nada |
| `PUT /characters/{id}/elecciones` | Guardar una elección |
| `POST /characters/{id}/descanso`, `/espacios` | Descansos y espacios de conjuro |
| `/characters/{id}/objetos`, `/conjuros` | Inventario y conjuros |
| `POST /characters/{id}/duplicar`, `POST` y `DELETE /compartir` | Copia y enlace público |
| `GET /compartidos/{token}` | Ficha compartida, sin las notas y de solo lectura |

### Reglas básicas (SRD 5.1)
`public/Data/srd/srd_5e.json` tiene el contenido básico en español (manual `SRD_5E`). Lo carga `SrdSeeder`, que se puede repetir:

```bash
php artisan migrate
php artisan db:seed --class=SrdSeeder
```

Con Docker no hace falta: el contenedor lo añade al arrancar si la base no lo tiene. El SRD 5.1 es de Wizards of the Coast y se
publica con licencia CC-BY-4.0; la atribución obligatoria está en la descripción del manual y no hay que quitarla.
