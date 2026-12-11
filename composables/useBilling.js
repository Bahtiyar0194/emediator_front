// Пакет подписей текущего пользователя — общее состояние кабинета.
// Значок в шапке, плашки и вкладка соглашения читают одно и то же; окно пакета
// одно на весь кабинет (layouts/dashboard.vue).
//
// billing: ответ /billing/me — { payer, starter_only, welcome, balance, spent, open, packages, orders }.
// У администратора и обычного пользователя payer=false: подписи им не нужны.

// Что сделать после закрытия окна (например, вернуть окно соглашения)
let afterClose = null;

export const useBilling = () => {
  const billing = useState("billing", () => null);
  const modalVisible = useState("billingModalVisible", () => false);
  const { $axiosPlugin } = useNuxtApp();

  const load = async () => {
    try {
      billing.value = (await $axiosPlugin.get("/billing/me")).data;
    } catch {
      // Вспомогательные данные: без них сервер всё равно не даст подписать без подписей
      billing.value = null;
    }
  };

  const openModal = ({ onClose = null } = {}) => {
    afterClose = onClose;
    modalVisible.value = true;
  };

  const closeModal = () => {
    modalVisible.value = false;
    const callback = afterClose;
    afterClose = null;
    callback?.();
  };

  return { billing, modalVisible, load, openModal, closeModal };
};
