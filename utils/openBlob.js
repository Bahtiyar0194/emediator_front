// Открыть файл, который API отдаёт только с токеном входа. Вкладку открываем сразу,
// до запроса: открытую после ожидания браузер блокирует как всплывающее окно.
export const openBlob = async (axios, url) => {
  const tab = window.open("", "_blank");

  try {
    const { data } = await axios.get(url, { responseType: "blob" });
    const blobUrl = URL.createObjectURL(data);

    if (tab) tab.location.href = blobUrl;
    else window.location.href = blobUrl;

    setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
  } catch (error) {
    tab?.close();
    throw error;
  }
};
