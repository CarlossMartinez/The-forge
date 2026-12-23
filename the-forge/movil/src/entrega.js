// Sacar cosas de la aplicación: el menú de compartir del móvil, el portapapeles y los archivos

// Abre el menú de compartir. Devuelve false si no hay o no admite esto; cerrarlo sin elegir no es un fallo
export async function abreMenu(datos) {
    if (!navigator.share || (navigator.canShare && !navigator.canShare(datos))) return false;
    try {
        await navigator.share(datos);
        return true;
    } catch (e) {
        return e.name === 'AbortError';
    }
}

export async function copiaTexto(texto) {
    try {
        await navigator.clipboard.writeText(texto);
        return true;
    } catch {
        return false;
    }
}

// "Señor Ñu" => "senor-nu"
const enNombre = (texto) => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

// Con el menú de compartir si admite archivos .json; si no, lo descarga
export async function entregaArchivo(texto, nombre) {
    const archivo = new File([texto], `${enNombre(nombre) || 'personaje'}.json`, { type: 'application/json' });
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [archivo] }) && await abreMenu({ files: [archivo] })) return;
    const url = URL.createObjectURL(archivo);
    const enlace = Object.assign(document.createElement('a'), { href: url, download: archivo.name });
    document.body.append(enlace);
    enlace.click();
    enlace.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
