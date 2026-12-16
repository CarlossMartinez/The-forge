export interface Item{
    id : number,
    name : string,
    description : string,
    type : string,
    rarity : string,
    // ! antes ponía "wheight", la columna en la BD es "weight"
    weight : number | null,
    value : number | null,
    manual_code : string,
}
