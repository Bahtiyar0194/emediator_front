<template>
  <!-- Поле формы с плавающей подписью: подпись показывает ошибку поля, если она есть.
       Значение читается здесь же (target[field]), а не родителем: при вводе
       перерисовывается только это поле, а не вся форма -->
  <div class="form-group-border active">
    <i :class="icon" aria-hidden="true"></i>
    <input v-if="mask" v-model="target[field]" v-mask="mask" v-bind="inputAttrs" />
    <input v-else v-model="target[field]" v-bind="inputAttrs" />
    <label :for="id" :class="{ 'label-error': invalid }">
      {{ labelText }}
    </label>
    <!-- Идёт поиск по значению поля (например, человека по ИИН) — индикатор прямо в поле -->
    <span
      v-if="loading"
      class="field-spinner"
      role="status"
      :aria-label="loadingLabel"
      :title="loadingLabel"
    >
      <i class="ph ph-spin ph-spinner-gap" aria-hidden="true"></i>
    </span>
  </div>
</template>

<script setup>
import { computed, toRef } from "vue";
import { useFieldError } from "../../composables/useFieldError";

const props = defineProps({
  // Объект и имя поля в нём: target[field] — значение
  target: {
    type: Object,
    required: true,
  },
  field: {
    type: String,
    required: true,
  },
  id: {
    type: String,
    required: true,
  },
  icon: {
    type: String,
    default: "ph ph-pencil-simple",
  },
  // Ключ перевода поля: base.title — подпись, base.required / base.invalid — ошибки
  base: {
    type: String,
    required: true,
  },
  // Ошибки валидации сервера и ключ ошибки этого поля
  errors: {
    type: Object,
    required: true,
  },
  errorKey: {
    type: String,
    required: true,
  },
  // Значение в правильном формате, но отклонено сервером по другой причине
  // (например, ИИН совпадает с другой стороной) — показываем текст сервера
  serverErrorWhen: {
    type: Function,
    default: null,
  },
  mask: {
    type: String,
    default: null,
  },
  type: {
    type: String,
    default: "text",
  },
  inputmode: {
    type: String,
    default: null,
  },
  autocomplete: {
    type: String,
    default: null,
  },
  placeholder: {
    type: String,
    default: " ",
  },
  loading: {
    type: Boolean,
    default: false,
  },
  loadingLabel: {
    type: String,
    default: null,
  },
});

const { t } = useI18n();
const { hasError, errorText } = useFieldError(toRef(props, "errors"));

const invalid = computed(() => hasError(props.errorKey));

const inputAttrs = computed(() => ({
  id: props.id,
  type: props.type,
  inputmode: props.inputmode,
  autocomplete: props.autocomplete,
  placeholder: props.placeholder,
  "aria-invalid": invalid.value ? "true" : null,
  "aria-busy": props.loading ? "true" : null,
}));

const labelText = computed(() => {
  const value = props.target[props.field];
  const serverErrors = props.errors?.[props.errorKey];

  if (serverErrors && props.serverErrorWhen?.(value)) {
    return serverErrors[0];
  }

  return errorText(props.errorKey, value, props.base) || t(`${props.base}.title`);
});
</script>
