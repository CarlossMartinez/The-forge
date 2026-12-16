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
