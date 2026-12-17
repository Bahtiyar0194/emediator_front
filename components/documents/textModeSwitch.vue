<template>
  <!-- Как писать текст документа: по пунктам или одним окном. Текст между режимами не переносится -->
  <div class="col-span-12">
    <p :id="`${uid}-title`" class="text-mode-title">{{ $t("pages.documents.text_mode.title") }}</p>

    <div class="text-mode" role="radiogroup" :aria-labelledby="`${uid}-title`">
      <label
        v-for="option in options"
        :key="String(option.free)"
        class="text-mode-option"
        :class="{ selected: option.free === isFree }"
      >
        <input
          type="radio"
          class="sr-only"
          :name="`${uid}-mode`"
          :checked="option.free === isFree"
          @change="pick(option.free, $event)"
        />
        <i :class="option.icon" aria-hidden="true"></i>
        {{ option.label }}
      </label>
    </div>

    <div v-if="confirming" class="undo-bar mt-3" role="alert">
      <i class="pi pi-exclamation-triangle text-corp" aria-hidden="true"></i>
      <span class="undo-bar-text">{{ $t("pages.documents.text_mode.confirm") }}</span>
      <button type="button" class="btn btn-sm btn-outline-primary" @click="apply(!isFree)">
        {{ $t("pages.documents.text_mode.confirm_ok") }}
      </button>
      <button type="button" class="btn btn-sm btn-light" @click="confirming = false">
        {{ $t("cancel") }}
      </button>
    </div>

    <!-- Прежний текст ещё можно вернуть -->
    <p v-else-if="otherText" class="field-hint mt-2">
      <i class="pi pi-info-circle" aria-hidden="true"></i>
      <span>{{ $t("pages.documents.text_mode.kept", { mode: otherLabel }) }}</span>
    </p>
  </div>
</template>

<script setup>
import { computed, ref, shallowRef, watch } from "vue";
import { hasText, isFreeText, sameText } from "../../utils/freeText";
import { uniqueId } from "../../utils/uniqueId";

const props = defineProps({
  points: {
    type: Array,
    required: true,
  },
  lang: {
    type: String,
    default: "ru",
  },
  // Чистый текст режима: (free) => points
  fresh: {
    type: Function,
    required: true,
  },
  // Тексты, которые не жалко заменить: типовой и выбранный шаблон, () => [points, …]
  sources: {
    type: Function,
    required: true,
  },
});

const emit = defineEmits(["replace"]);

const { t } = useI18n();
const uid = uniqueId("text-mode");

const isFree = computed(() => isFreeText(props.points));

const options = computed(() => [
  { free: false, icon: "bi bi-list-ol", label: t("pages.documents.text_mode.points") },
  { free: true, icon: "bi bi-file-text", label: t("pages.documents.text_mode.free") },
]);
const otherLabel = computed(() => options.value.find((option) => option.free !== isFree.value).label);

// Текст прежнего режима — до сохранения документа: { free, points, lang }
const kept = shallowRef(null);

// Язык документа сменили — прежний текст уже на другом языке
const otherText = computed(() => {
  const value = kept.value;
  return value && value.free !== isFree.value && value.lang === props.lang ? value : null;
});

const confirming = ref(false);
// Текст заменили другим способом (шаблон, язык) — вопрос больше не актуален
watch(() => [props.points, props.lang], () => (confirming.value = false));

const isChanged = () =>
  hasText(props.points) && !props.sources().some((source) => sameText(source, props.points));

const pick = (free, event) => {
  // Отметку ставит режим самого текста, а не нажатие: пока не подтвердили, он прежний
  event.target.checked = false;
  event.currentTarget.closest("[role=radiogroup]")
    .querySelectorAll("input")
    .forEach((input, index) => (input.checked = options.value[index].free === isFree.value));

  if (free === isFree.value) return;

  // Терять нечего: текст прежнего режима вернётся или нынешний ещё не правили
  if (otherText.value || !isChanged()) {
    apply(free);
    return;
  }

  confirming.value = true;
};

const apply = (free) => {
  const next = otherText.value ? otherText.value.points : props.fresh(free);

  // Без копии: замена присваивает новый массив, прежний больше никто не меняет
  kept.value = hasText(props.points)
    ? { free: isFree.value, points: props.points, lang: props.lang }
    : null;
  confirming.value = false;

  emit("replace", next);
};
</script>
