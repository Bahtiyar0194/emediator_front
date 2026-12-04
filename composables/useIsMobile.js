import { onMounted, ref } from "vue";

/**
 * Телефон или планшет — по данным браузера.
 * Нужен, чтобы предлагать подходящий способ подписи:
 * NCALayer работает только на компьютере, приложения eGov открываются только на телефоне.
 */
export const detectMobile = () => {
    if (typeof navigator === "undefined") return false;

    // Chromium сообщает это напрямую (планшеты Android при этом — false, их ловим ниже по User-Agent)
    if (navigator.userAgentData?.mobile === true) return true;

    const ua = navigator.userAgent || "";

    if (/Android|iPhone|iPad|iPod|Mobile|Opera Mini|IEMobile/i.test(ua)) return true;

    // iPad с iPadOS 13+ представляется компьютером Mac, но у него сенсорный экран
    return /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
};

// До загрузки в браузере (на сервере) считаем устройство компьютером
export function useIsMobile() {
    const isMobile = ref(false);

    onMounted(() => {
        isMobile.value = detectMobile();
    });

    return isMobile;
}
