// Простые всплывающие уведомления (тосты).
// Состояние общее для всего приложения, контейнер — components/ui/toastContainer.vue.
//
// Использование:
//   const toast = useToast();
//   toast.error({ title: "Ошибка", message: "Не удалось сохранить" });
//   toast.success({ title: "Сохранено" });

let nextId = 1;

export const useToast = () => {
  const toasts = useState("toasts", () => []);

  const remove = (id) => {
    toasts.value = toasts.value.filter((toast) => toast.id !== id);
  };

  const show = ({ type = "info", title = "", message = "", timeout = 6000 }) => {
    const id = nextId++;

    // Не дублируем одинаковое уведомление, если оно уже на экране
    const duplicate = toasts.value.find(
      (toast) =>
        toast.type === type &&
        toast.title === title &&
        toast.message === message,
    );

    if (duplicate) {
      return duplicate.id;
    }

    toasts.value = [...toasts.value, { id, type, title, message }];

    if (timeout > 0 && import.meta.client) {
      setTimeout(() => remove(id), timeout);
    }

    return id;
  };

  return {
    toasts,
    show,
    remove,
    // Ошибки висят дольше — их нужно успеть прочитать
    error: (options) => show({ timeout: 10000, ...options, type: "error" }),
    success: (options) => show({ ...options, type: "success" }),
    info: (options) => show({ ...options, type: "info" }),
    warning: (options) => show({ timeout: 8000, ...options, type: "warning" }),
  };
};
