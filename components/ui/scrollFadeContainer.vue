<template>
  <div
    ref="container"
    class="scroll-fade"
    :class="maskClass"
    :style="{
      maxHeight: maxHeightValue,
      '--fade': props.fadeSize + 'px',
    }"
    @scroll="onScroll"
  >
    <slot />
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from "vue";

const props = defineProps({
  // Число — высота в пикселях, строка — любое CSS-значение
  // (например "calc(80vh - 140px)" или "var(--some-height)")
  maxHeight: {
    type: [Number, String],
    required: true,
  },
  fadeSize: {
    type: Number,
    default: 40,
  },
});

const maxHeightValue = computed(() =>
  typeof props.maxHeight === "number"
    ? props.maxHeight + "px"
    : props.maxHeight,
);

const container = ref(null);
const isAtTop = ref(true);
const isAtBottom = ref(false);

let resizeObserver = null;
let mutationObserver = null;

/* ---------- scroll helpers ---------- */

const scrollToTop = (smooth = false) => {
  if (!container.value) return;

  container.value.scrollTo({
    top: 0,
    behavior: smooth ? "smooth" : "auto",
  });
};

const scrollToBottom = (smooth = false) => {
  if (!container.value) return;

  container.value.scrollTo({
    top: container.value.scrollHeight,
    behavior: smooth ? "smooth" : "auto",
  });
};

const isNearBottom = (offset = 40) => {
  const el = container.value;
  if (!el) return false;

  return el.scrollHeight - el.scrollTop - el.clientHeight < offset;
};

/* ---------- scroll handler ---------- */

const onScroll = () => {
  const el = container.value;
  if (!el) return;

  // Запас в 2 px: при масштабе экрана 125–200% scrollTop дробный, и в самом низу
  // сумма не дотягивает до scrollHeight — затухание оставалось и прятало последнюю строку
  // (например, текст кнопки «Сохранить» в мастере)
  const EDGE = 2;
  isAtTop.value = el.scrollTop <= EDGE;
  isAtBottom.value = Math.ceil(el.scrollTop + el.clientHeight) >= el.scrollHeight - EDGE;
};

/* ---------- lifecycle ---------- */

onMounted(async () => {
  await nextTick();

  onScroll();

  // 👇 следим за изменением размеров контейнера
  resizeObserver = new ResizeObserver(() => {
    onScroll(); // пересчёт maskClass
  });

  resizeObserver.observe(container.value);

  // Содержимое меняет высоту без прокрутки (другой шаг мастера, раскрытый раздел,
  // загрузившийся PDF) — пересчитываем и по нему
  // Не чаще раза за кадр: при наборе текста редактор меняет DOM постоянно
  let framePending = false;
  mutationObserver = new MutationObserver(() => {
    if (framePending) return;
    framePending = true;
    requestAnimationFrame(() => {
      framePending = false;
      onScroll();
    });
  });
  mutationObserver.observe(container.value, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "style"] });
});

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  mutationObserver?.disconnect();
});

/* ---------- fade mask ---------- */

const maskClass = computed(() => {
  if (isAtTop.value && isAtBottom.value) return "mask-none";
  if (isAtTop.value) return "mask-bottom";
  if (isAtBottom.value) return "mask-top";
  return "mask-both";
});

defineExpose({
  scrollToTop,
  scrollToBottom,
});
</script>
