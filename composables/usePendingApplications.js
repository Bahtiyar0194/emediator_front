// Число заявок медиаторов, ждущих проверки, — значок у пункта меню «Заявки медиаторов».
// Общее состояние: страница заявок обновляет его после решения.
export const usePendingApplications = () => {
  const count = useState("pendingApplications", () => 0);
  const { $axiosPlugin } = useNuxtApp();

  const refresh = async () => {
    try {
      count.value = (await $axiosPlugin.get("/mediator_applications/pending-count")).data.pending || 0;
    } catch {
      /* значок вспомогательный — при сбое оставляем прежнее число */
    }
  };

  return { count, refresh };
};
