<template>
  <!--
    Страницы PDF рисуются по мере прокрутки: страница рисуется, когда подходит
    к видимой области, и дальше остаётся. До этого на её месте — заглушка
    с точными пропорциями страницы, поэтому прокрутка не прыгает.
  -->
  <div ref="root" class="pdf-pages">
    <div
      v-for="(page, index) in pages"
      :key="page.number"
      :ref="(el) => setPageRef(el, index)"
      class="pdf-page-slot"
      :class="{ 'pdf-page-placeholder': !page.rendered }"
      :data-index="index"
      :style="page.rendered ? null : { aspectRatio: page.ratio }"
    >
      <VuePdfEmbed
        v-if="page.visible"
        :source="doc"
        :page="page.number"
        :scale="scale"
        @rendered="page.rendered = true"
      />
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, watch } from "vue";
import VuePdfEmbed, { useVuePdfEmbed } from "vue-pdf-embed";

/**
 * Просмотр PDF. Единственное место, где подключается vue-pdf-embed (с ним pdf.js,
 * около 2,7 МБ), — поэтому компонент загружают лениво (utils/pdfViewer.js).
 */
const props = defineProps({
  // ArrayBuffer файла; pdf.js забирает (detach) буфер — для скачивания нужна своя копия
  source: {
    type: [Object, ArrayBuffer, Uint8Array, String],
    required: true,
  },
  // Предел плотности пикселей canvas: на экранах ×3 страница в полной плотности
  // занимает около 6,5 МБ памяти, а на глаз ×2 почти не отличается
  maxPixelRatio: {
    type: Number,
    default: 2,
  },
});

const emit = defineEmits(["loaded", "error"]);

const { doc } = useVuePdfEmbed({
  source: computed(() => props.source),
  onError: (error) => emit("error", error),
});

// Множитель к devicePixelRatio внутри vue-pdf-embed (размер страницы на экране не меняет)
const scale = computed(() => {
  const ratio = (typeof window !== "undefined" && window.devicePixelRatio) || 1;
  return Math.min(1, props.maxPixelRatio / ratio);
});

/* ---------- Какие страницы рядом с видимой областью ---------- */

const root = ref(null);
const pageEls = [];
let observer = null;

// { number, ratio, visible, rendered }
const pages = ref([]);

watch(doc, async (value) => {
  // Новый документ — прежние страницы и наблюдение за ними больше не нужны
  observer?.disconnect();
  observer = null;
  pageEls.length = 0;
  pages.value = [];
  if (!value) return;

  // Пропорции всех страниц — без отрисовки (только размеры из описания страниц)
  const list = await Promise.all(
    Array.from({ length: value.numPages }, async (_, i) => {
      const page = await value.getPage(i + 1);
      const [x1, y1, x2, y2] = page.view;
      const rotated = page.rotate % 180 !== 0;
      const width = rotated ? y2 - y1 : x2 - x1;
      const height = rotated ? x2 - x1 : y2 - y1;
      return { number: i + 1, ratio: `${width} / ${height}`, visible: false, rendered: false };
    }),
  );

  if (doc.value !== value) return;
  pages.value = list;
  emit("loaded", value.numPages);
});

// Ближайший предок с прокруткой (scrollFadeContainer); нет — окно браузера
const scrollParent = (el) => {
  for (let node = el?.parentElement; node; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node);
    if (overflowY === "auto" || overflowY === "scroll") return node;
  }
  return null;
};

const ensureObserver = () => {
  if (observer || typeof IntersectionObserver === "undefined" || !root.value) return;

  observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;

        const page = pages.value[Number(entry.target.dataset.index)];
        if (page) page.visible = true;

        // Нарисованная страница остаётся — следить за ней больше не нужно
        observer.unobserve(entry.target);
      }
    },
    // Рисуем заранее — на экран вперёд, чтобы при прокрутке страница была готова
    { root: scrollParent(root.value), rootMargin: "100% 0px" },
  );
};

const setPageRef = (el, index) => {
  if (!el) return;
  if (pageEls[index] === el) return;
  pageEls[index] = el;

  ensureObserver();

  if (observer) {
    observer.observe(el);
  } else {
    // Без IntersectionObserver (очень старые браузеры) — все страницы сразу
    const page = pages.value[index];
    if (page) page.visible = true;
  }
};

onBeforeUnmount(() => {
  observer?.disconnect();
  observer = null;
});
</script>
