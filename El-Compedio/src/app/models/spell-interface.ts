// ! antes exportaba "Feat" (copy-paste), ahora es Spell
export interface Spell{
    id : number,
    name : string,
    description : string,
    level : number,
    school : string,
    casting_time: string,
    duration: string,
    range : string,
    components : string, 
    manual_code : string,
    // Lo que se tira al lanzarlo
    datos? : DatosConjuro | null,
}

// ? Los valida back-forge/app/Support/TiradaDeConjuro.php
export interface DatosConjuro{
    ataque? : 'distancia' | 'cuerpo' | null,
    salvacion? : string | null,
    mitad? : boolean | null,
    dano? : string | null,
    tipo_dano? : string | null,
    dano2? : string | null,
    tipo_dano2? : string | null,
    cura? : string | null,
    suma_mod? : boolean | null,
    rayos? : number | null,
    rayos_por_nivel? : number | null,
    escala? : 'dano' | 'rayos' | null,
    por_nivel? : string | null,
    cada? : number | null,
}
