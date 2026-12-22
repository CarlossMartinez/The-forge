// Sin mayúsculas ni tildes, para que al buscar "dragon" salga "Dragón"
export function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}
