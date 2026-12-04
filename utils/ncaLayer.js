import { NCALayerClient } from "ncalayer-js-client";

/**
 * Подключение к NCALayer, которое можно повторять.
 * Клиент запоминает соединение даже после неудачи, и следующий connect()
 * сразу падает («Подключение уже выполнено»). Поэтому живое соединение
 * переиспользуем, а оборванное или неудачное заменяем новым клиентом.
 */
export const connectNCALayer = async (clientRef) => {
    const ws = clientRef.value?.wsConnection;

    // 1 — WebSocket.OPEN
    if (ws && ws.readyState === 1) return clientRef.value;

    try {
        ws?.close();
    } catch (err) {
        /* соединение уже закрыто */
    }

    clientRef.value = new NCALayerClient();
    await clientRef.value.connect();

    return clientRef.value;
};
