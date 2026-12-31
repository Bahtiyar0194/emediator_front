// Уведомления в кабинете («колокольчик»). Общее состояние: колокольчик опрашивает сервер
// (components/notifications/notificationBell.vue; с Reverb — по сигналу о новом), страница документов обновляет его,
// когда открывает документ: сервер отмечает уведомления по нему прочитанными.
export const useNotifications = () => {
  const items = useState("notifications", () => []);
  const unread = useState("notificationsUnread", () => 0);
  const failed = useState("notificationsFailed", () => false);
  const loaded = useState("notificationsLoaded", () => false);
  // Самое новое уведомление, которое уже показали: более новые — повод для всплывающего сообщения
  const lastSeenId = useState("notificationsLastSeen", () => 0);
  // Растёт, когда пришли новые уведомления: страница документов обновляет список
  const version = useState("notificationsVersion", () => 0);
  // Меню кабинета: sign — документы ждут вашей подписи, profile — в профиле нужно действие
  const menu = useState("notificationsMenu", () => ({ sign: 0, profile: false }));
  // Значки «Заказы подписей» и «Заявки медиаторов» (usePendingOrders, usePendingApplications)
  const pendingOrders = useState("pendingOrders", () => 0);
  const pendingApplications = useState("pendingApplications", () => 0);
  // Куда подключиться за мгновенными сигналами (Reverb); null — только опрос
  const realtime = useState("notificationsRealtime", () => null);
  const { $axiosPlugin } = useNuxtApp();
  const { locale } = useI18n();

  let pending = null;

  // Возвращает новые непрочитанные уведомления (при первой загрузке — пусто)
  const refresh = () => {
    if (pending) return pending;

    pending = $axiosPlugin
      .get("/notifications", { params: { lang: locale.value } })
      .then((response) => {
        const list = response.data.items || [];
        const fresh = loaded.value
          ? list.filter((item) => !item.read && item.id > lastSeenId.value)
          : [];

        items.value = list;
        unread.value = response.data.unread || 0;
        menu.value = response.data.menu || { sign: 0, profile: false };
        // null — этих пунктов в меню нет: значки не трогаем
        if (menu.value.orders != null) pendingOrders.value = menu.value.orders;
        if (menu.value.applications != null) pendingApplications.value = menu.value.applications;
        realtime.value = response.data.realtime || null;
        failed.value = false;
        lastSeenId.value = Math.max(lastSeenId.value, ...list.map((item) => item.id), 0);
        loaded.value = true;

        if (fresh.length) version.value++;

        return fresh;
      })
      .catch(() => {
        // Колокольчик вспомогательный: при сбое оставляем прежний список
        failed.value = !loaded.value;
        return [];
      })
      .finally(() => {
        pending = null;
      });

    return pending;
  };

  const markRead = (item) => {
    if (item.read) return;

    item.read = true;
    unread.value = Math.max(0, unread.value - 1);
    $axiosPlugin.post(`/notifications/${item.id}/read`).catch(() => {});
  };

  const markAllRead = () => {
    items.value.forEach((item) => {
      item.read = true;
    });
    unread.value = 0;
    $axiosPlugin.post("/notifications/read_all").catch(() => {});
  };

  // Вошёл другой человек — чужие уведомления не показываем
  const reset = () => {
    items.value = [];
    unread.value = 0;
    failed.value = false;
    loaded.value = false;
    lastSeenId.value = 0;
    menu.value = { sign: 0, profile: false };
    realtime.value = null;
  };

  return { items, unread, failed, loaded, version, menu, realtime, refresh, markRead, markAllRead, reset };
};
