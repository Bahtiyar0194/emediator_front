<template>
  <!-- Код из нескольких цифр — ячейками. Внутри одно настоящее поле поверх ячеек:
       вставка из буфера, удаление, цифровая клавиатура и экранный диктор работают как обычно -->
  <div class="otp" :class="{ invalid, focused }">
    <input
      ref="input"
      :id="id"
      class="otp-input"
      :value="modelValue"
      type="text"
      inputmode="numeric"
      pattern="[0-9]*"
      autocomplete="off"
      :aria-label="label"
      :aria-invalid="invalid ? 'true' : null"
      :aria-describedby="describedby || null"
      :disabled="disabled"
      @input="onInput"
      @focus="onFocus"
      @blur="focused = false"
      @click="toEnd"
      @keyup="toEnd"
    />
    <span
      v-for="index in length"
      :key="index"
      class="otp-cell"
      :class="{ filled: index <= modelValue.length, active: focused && index === activeIndex }"
      aria-hidden="true"
    >
      {{ modelValue[index - 1] || "" }}
    </span>
  </div>
</template>

<script setup>
import { computed, ref } from "vue";

const props = defineProps({
  modelValue: {
    type: String,
    default: "",
  },
  length: {
    type: Number,
    default: 4,
  },
  id: {
    type: String,
    default: null,
  },
  // Название поля для экранного диктора (видимой подписи у ячеек нет)
  label: {
    type: String,
    default: null,
  },
  describedby: {
    type: String,
    default: null,
  },
  invalid: {
    type: Boolean,
    default: false,
  },
  disabled: {
    type: Boolean,
    default: false,
  },
  // Вставили больше цифр, чем ячеек (например, весь номер телефона) — берём последние,
  // а не первые. Обычный набор по-прежнему останавливается на последней ячейке
  keepLastOnPaste: {
    type: Boolean,
    default: false,
  },
});

// complete — введены все цифры
const emit = defineEmits(["update:modelValue", "complete"]);

const input = ref(null);
const focused = ref(false);

// Ячейка, куда попадёт следующая цифра (все заполнены — последняя)
const activeIndex = computed(() => Math.min(props.modelValue.length + 1, props.length));

// Курсор всегда в конце: цифры вводятся и стираются по порядку, как в ячейках
const toEnd = () => {
  const el = input.value;
  if (!el) return;
  const end = el.value.length;
  if (el.selectionStart !== end || el.selectionEnd !== end) el.setSelectionRange(end, end);
};

const onFocus = () => {
  focused.value = true;
  // Без задержки мобильные браузеры ставят курсор туда, куда пришёлся палец
  setTimeout(toEnd, 0);
};

const onInput = (event) => {
  const all = event.target.value.replace(/\D/g, "");
  const pasted = event.inputType === "insertFromPaste" || event.inputType === "insertReplacementText";
  const digits =
    props.keepLastOnPaste && pasted && all.length > props.length
      ? all.slice(-props.length)
      : all.slice(0, props.length);

  if (event.target.value !== digits) event.target.value = digits;

  emit("update:modelValue", digits);
  if (digits.length === props.length) emit("complete", digits);
};

defineExpose({
  focus: () => input.value?.focus(),
});
</script>
