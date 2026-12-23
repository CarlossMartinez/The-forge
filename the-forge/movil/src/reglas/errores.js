// Las pantallas leen los errores como los del servidor: error.response.data.message
export class ErrorDeReglas extends Error {
    constructor(mensaje, status = 422) {
        super(mensaje);
        this.response = { status, data: { message: mensaje } };
    }
}

export function falla(mensaje, status) {
    throw new ErrorDeReglas(mensaje, status);
}
