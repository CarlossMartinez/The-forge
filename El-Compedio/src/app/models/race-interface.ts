export interface Race{
    id : number, 
    name: string,
    // ! antes ponía "descriptionn", el back devuelve "description"
    description : string,
    manual_code : string
}
