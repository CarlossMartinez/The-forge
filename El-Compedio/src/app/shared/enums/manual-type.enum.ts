/**
 * ! OJO: en la migración de manuals el enum está escrito "Hombrew" (sin la e)
 * ! y StoreManualRequest valida "in:Hombrew,Oficial,Premium".
 * ! El valor tiene que coincidir con la BD o el back rechaza el manual.
 */
export enum ManualType {
    Homebrew = "Hombrew",
    Oficial = "Oficial",
    Premium = "Premium"
}
