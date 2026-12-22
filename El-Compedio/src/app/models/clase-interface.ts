export interface Clase{
    id : number,
    name : string,
    description : string,
    hit_die : number,
    // ! antes ponía "spelcaster", la columna en la BD es "spellcaster"
    spellcaster: boolean,
    spellcasting_ability : string | null,
    manual_code : string
}

// * Lo que devuelve /clases/usables: clases (de cualquier manual) de las que puedo colgar una subclase
export interface ClaseUsable{
    id : number,
    name : string,
    manual_code : string,
    manual_name : string,
    // false = ya la usa una subclase de este manual, pero su manual se ha desactivado
    usable : boolean
}
