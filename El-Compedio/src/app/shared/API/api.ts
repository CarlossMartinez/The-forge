/**
 * ? Todas las rutas de la API en un solo sitio. Se concatenan con environment.apiUrl
 * ? Si cambia algo en back-forge/routes/api.php, solo hay que tocarlo aquí.
 */
export const API = {
    MANUALS : {
        GETALL: '/Compedium/manuals',
        GETFULL: '/Compedium/manuals/full', 
        // POST crear | PUT /{manual_code} editar | DELETE /{manual_code} eliminar
        BASE: '/Compedium/manuals',
        DISABLE: '/Compedium/manuals/disable',
        ENABLE: '/Compedium/manuals/enable',
        BY_USER: '/Compedium/manuals/user',
    },
    AUTH : {
        // Devuelven {url} para redirigir al proveedor OAuth
        GITHUB: '/auth/github',
        GOOGLE: '/auth/google',
        ME: '/user',
        LOGOUT: '/logout',
    },
    // Clases de mis manuales y de los activos de otros (para el select de subclases)
    CLASES_USABLES: '/Compedium/clases/usables',
    // * Cada sección del manual tiene el mismo CRUD: GET, POST, PUT /{id}, DELETE /{id}
    SECTIONS : {
        spells: '/Compedium/spells',
        races: '/Compedium/races',
        subraces: '/Compedium/subraces',
        feats: '/Compedium/feats',
        backgrounds: '/Compedium/backgrounds',
        // ! la relación en el modelo se llama "classes" pero la ruta es "clases"
        classes: '/Compedium/clases',
        subclasses: '/Compedium/subclasses',
        items: '/Compedium/items',
        passives: '/Compedium/passives',
        stats: '/Compedium/stats',
    },
} as const;
