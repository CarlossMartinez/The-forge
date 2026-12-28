import api from '../api';

let pedido = null;

// El manual entero, que se pide una vez. Si falla, la próxima vez se vuelve a intentar
export function cargaManual() {
    pedido ??= api.get('/dragon-ball').then((r) => r.data).catch((e) => {
        pedido = null;
        throw e;
    });
    return pedido;
}
