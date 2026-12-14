<template>
  <div
    class="modal-backdrop"
    :class="isVisible && 'show'"
    @click.self="props.closeOnClickSelf && closeModal()"
  >
    <div
      ref="modalDialog"
      class="modal"
      :class="props.className"
      tabindex="-1"
      role="dialog"
      :aria-modal="isVisible ? 'true' : 'false'"
      :aria-labelledby="hasHeaderContent ? dialogTitleId : undefined"
      :aria-label="hasHeaderContent ? undefined : props.ariaLabel"
      :aria-busy="props.showLoader ? 'true' : 'false'"
      :style="bodyMaxHeight ? { '--modal-body-max-h': `${bodyMaxHeight}px` } : undefined"
      @keydown="handleDialogKeydown"
    >
      <loader
        v-if="props.showLoader"
        :className="
          props.loaderOpacityFull === true ? 'overlay opacity-full' : 'overlay'
        "
        :showPendingText="props.showPendingText"
        :pendingText="props.pendingText"
        :progress="props.progress"
      />
      <div ref="modalHeader" class="modal-header">
        <div v-if="hasHeaderContent" :id="dialogTitleId">
          <slot name="header_content" />
        </div>
        <button
          type="button"
          :title="$t('close')"
          :aria-label="$t('close')"
          @click="closeModal"
          class="modal-close-button"
        >
          <i class="bi bi-x"></i>
        </button>
      </div>
      <!-- Содержимое закрытого окна не создаётся: на странице много окон, и их формы,
           вкладки и подписи иначе строились бы заранее. После закрытия оно живёт
           ещё на время анимации, чтобы окно не пустело на глазах -->
      <div class="modal-body">
        <slot v-if="bodyMounted" name="body_content" />
      </div>
    </div>
  </div>
</template>

<script setup>
import loader from "./loader.vue";

const slots = useSlots();
const instance = getCurrentInstance();
const dialogTitleId = `modal-title-${instance?.uid ?? "dialog"}`;
const modalDialog = ref(null);
const isVisible = ref(false);

// Содержимое создано: открыто или ещё закрывается (длительность анимации — .modal-backdrop)
const CLOSE_ANIMATION_MS = 250;
const bodyMounted = ref(false);
let unmountTimer = null;

watch(isVisible, (visible) => {
  clearTimeout(unmountTimer);

  if (visible) {
    bodyMounted.value = true;
    return;
  }

  if (props.keepContent) return;

  unmountTimer = setTimeout(() => {
    if (!isVisible.value) bodyMounted.value = false;
  }, CLOSE_ANIMATION_MS);
}, { flush: "sync" });
const lastFocusedElement = ref(null);
const previousBodyOverflow = ref("");

const props = defineProps({
  show: {
    type: Boolean,
    required: true,
  },
  className: {
    type: String,
    required: false,
  },
  showLoader: {
    type: Boolean,
    required: false,
  },
  loaderOpacityFull: {
    type: Boolean,
    required: false,
  },
  onClose: {
    type: Function,
    required: true,
  },
  closeOnClickSelf: {
    type: Boolean,
    required: true,
  },
  showPendingText: {
    type: Boolean,
    required: false,
    default: false,
  },
  pendingText: {
    type: String,
    required: false,
    default: "",
  },
  progress: {
    type: Number,
    required: false,
  },
  ariaLabel: {
    type: String,
    required: false,
    default: "Dialog",
  },
  // Не удалять содержимое после закрытия: окно временно уступает место другому
  // и вернётся (например, карточка соглашения на время подписи) — без повторной загрузки
  keepContent: {
    type: Boolean,
    required: false,
    default: false,
  },
});

const hasHeaderContent = computed(() => Boolean(slots.header_content));

/* ---------- Высота содержимого ----------
   Окно должно целиком помещаться в видимую часть экрана, иначе центровка уводит его
   верх (с кнопкой «Закрыть») за край. 80vh мало подходит телефонам: vh в мобильных
   браузерах считается без адресной строки, а заголовок окна там занимает несколько строк.
   Поэтому высоту области содержимого считаем по window.innerHeight минус отступы и
   заголовок и отдаём в CSS-переменной --modal-body-max-h (её же берут вкладки окна). */
const modalHeader = ref(null);
const bodyMaxHeight = ref(null);
let headerObserver = null;

const updateBodyMaxHeight = () => {
  const dialog = modalDialog.value;
  const backdrop = dialog?.parentElement;
  if (!dialog || !backdrop || typeof window === "undefined") return;

  const px = (element, property) => parseFloat(getComputedStyle(element)[property]) || 0;
  const viewport = window.innerHeight;
  const available =
    viewport -
    px(backdrop, "paddingTop") -
    px(backdrop, "paddingBottom") -
    px(dialog, "paddingTop") -
    px(dialog, "paddingBottom") -
    px(dialog, "borderTopWidth") -
    px(dialog, "borderBottomWidth") -
    (modalHeader.value?.offsetHeight || 0);

  bodyMaxHeight.value = Math.max(160, Math.floor(Math.min(viewport * 0.8, available)));
};

const startHeightTracking = () => {
  if (typeof window === "undefined") return;
  updateBodyMaxHeight();
  window.addEventListener("resize", updateBodyMaxHeight);
  if (typeof ResizeObserver !== "undefined" && modalHeader.value && !headerObserver) {
    headerObserver = new ResizeObserver(updateBodyMaxHeight);
    headerObserver.observe(modalHeader.value);
  }
};

const stopHeightTracking = () => {
  if (typeof window === "undefined") return;
  window.removeEventListener("resize", updateBodyMaxHeight);
  headerObserver?.disconnect();
  headerObserver = null;
};

const getFocusableElements = () => {
  if (!modalDialog.value) {
    return [];
  }

  return Array.from(
    modalDialog.value.querySelectorAll(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ),
  ).filter((element) => !element.hasAttribute("hidden"));
};

const focusModal = () => {
  const focusableElements = getFocusableElements();
  const firstFocusableElement = focusableElements.find(
    (element) => !element.classList.contains("modal-close-button"),
  );

  if (firstFocusableElement) {
    firstFocusableElement.focus();
    return;
  }

  modalDialog.value?.focus();
};

const restoreFocus = () => {
  if (lastFocusedElement.value && typeof lastFocusedElement.value.focus === "function") {
    lastFocusedElement.value.focus();
  }
};

const syncBodyScrollLock = (shouldLock) => {
  if (typeof document === "undefined") {
    return;
  }

  if (shouldLock) {
    previousBodyOverflow.value = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return;
  }

  document.body.style.overflow = previousBodyOverflow.value;
};

const openModal = async () => {
  if (typeof document !== "undefined") {
    lastFocusedElement.value = document.activeElement;
  }

  isVisible.value = true;
  syncBodyScrollLock(true);

  await nextTick();
  startHeightTracking();
  focusModal();
};

const closeModal = () => {
  isVisible.value = false;
  stopHeightTracking();
  syncBodyScrollLock(false);
  restoreFocus();

  if (props.onClose) {
    props.onClose();
  }
};

const handleDialogKeydown = (event) => {
  if (!isVisible.value) {
    return;
  }

  if (event.key === "Escape") {
    event.preventDefault();
    closeModal();
    return;
  }

  if (event.key !== "Tab") {
    return;
  }

  const focusableElements = getFocusableElements();

  if (!focusableElements.length) {
    event.preventDefault();
    modalDialog.value?.focus();
    return;
  }

  const firstFocusableElement = focusableElements[0];
  const lastFocusableElement = focusableElements[focusableElements.length - 1];
  const activeElement = document.activeElement;

  if (event.shiftKey && activeElement === firstFocusableElement) {
    event.preventDefault();
    lastFocusableElement.focus();
    return;
  }

  if (!event.shiftKey && activeElement === lastFocusableElement) {
    event.preventDefault();
    firstFocusableElement.focus();
  }
};

watch(
  () => props.show,
  async (newVal) => {
    if (newVal) {
      await openModal();
      return;
    }

    isVisible.value = false;
    stopHeightTracking();
    syncBodyScrollLock(false);
    restoreFocus();
  },
  { immediate: true },
);

onBeforeUnmount(() => {
  clearTimeout(unmountTimer);
  stopHeightTracking();
  syncBodyScrollLock(false);
});
</script>
