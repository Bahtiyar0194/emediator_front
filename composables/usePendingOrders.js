// Число неоплаченных заказов подписей — значок у пункта меню «Заказы подписей».
// Общее состояние: страница заказов обновляет его после одобрения или отмены.
export const usePendingOrders = () => {
  const count = useState("pendingOrders", () => 0);
  const { $axiosPlugin } = useNuxtApp();

  const refresh = async () => {
    try {
      count.value = (await $axiosPlugin.get("/billing/orders/pending-count")).data.pending || 0;
    } catch {
      /* значок вспомогательный — при сбое оставляем прежнее число */
    }
  };

  return { count, refresh };
};
