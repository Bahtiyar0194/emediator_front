<template>
  <!-- ИИН и телефон — в одной строке; слот extra — для поля рядом (например, должности) -->
  <div class="col-span-12 sm:col-span-6 lg:col-span-4">
    <div class="form-group-border active">
      <i class="pi pi-id-card" aria-hidden="true"></i>
      <input
        :id="`${uid}-iin`"
        v-model="props.person.iin"
        v-mask="'############'"
        inputmode="numeric"
        autocomplete="off"
        placeholder=" "
        :aria-invalid="hasError(key('iin')) ? 'true' : null"
        :aria-busy="iinLoading ? 'true' : null"
      />
      <label :for="`${uid}-iin`" :class="{ 'label-error': hasError(key('iin')) }">
        {{ iinError || $t("form.iin.title") }}
      </label>
      <!-- Идёт поиск человека по ИИН — окно не блокируется, индикатор прямо в поле -->
      <span
        v-if="iinLoading"
        class="field-spinner"
        role="status"
        :aria-label="$t('pages.documents.iin_search.searching')"
        :title="$t('pages.documents.iin_search.searching')"
      >
        <i class="pi pi-spin pi-spinner" aria-hidden="true"></i>
      </span>
    </div>
  </div>

  <div class="col-span-12 sm:col-span-6 lg:col-span-4">
    <div class="form-group-border active">
      <i class="pi pi-phone" aria-hidden="true"></i>
      <input
        :id="`${uid}-phone`"
        v-model="props.person.data.phone"
        v-mask="'+7 (###) ###-####'"
        type="tel"
        inputmode="tel"
        autocomplete="off"
        placeholder="+7 (___) ___-____"
        :aria-invalid="hasError(key('data.phone')) ? 'true' : null"
      />
      <label :for="`${uid}-phone`" :class="{ 'label-error': hasError(key('data.phone')) }">
        {{ errorText(key("data.phone"), props.person.data.phone, "form.phone") || $t("form.phone.title") }}
      </label>
    </div>
  </div>

  <slot name="extra" />

  <div
    v-for="field in nameFields"
    :key="field.name"
    class="col-span-12 sm:col-span-6 lg:col-span-4"
  >
    <div class="form-group-border active">
      <i class="pi pi-user" aria-hidden="true"></i>
      <input
        :id="`${uid}-${field.name}`"
        v-model="props.person[field.name]"
        type="text"
        placeholder=" "
        :aria-invalid="hasError(key(field.name)) ? 'true' : null"
      />
      <label
        :for="`${uid}-${field.name}`"
        :class="{ 'label-error': hasError(key(field.name)) }"
      >
        {{ errorText(key(field.name), props.person[field.name], field.base) || $t(`${field.base}.title`) }}
      </label>
    </div>
  </div>

  <p class="col-span-12 party-subtitle">
    <i class="pi pi-map-marker" aria-hidden="true"></i>
    {{ $t("form.residential_address.title") }}
  </p>

  <addressFields
    v-model:location="props.person.data.location"
    :locations="props.locations"
    :errors="props.errors"
    :errorPrefix="key('data.location')"
    kind="home"
  />
</template>

<script setup>
import { computed, toRef } from "vue";
import addressFields from "./addressFields.vue";
import { useFieldError } from "../../composables/useFieldError";
import { uniqueId } from "../../utils/uniqueId";

/**
 * Данные человека: ИИН, телефон, ФИО и адрес проживания.
 * Используется для стороны (физлица или руководителя юрлица) и для представителя.
 * Рендерит ячейки сетки custom-grid — оборачивать в неё должен родитель.
 */
const props = defineProps({
  // { iin, last_name, first_name, given_name, data: { phone, location } }
  person: {
    type: Object,
    required: true,
  },
  locations: {
    type: [Array, Object],
    required: true,
  },
  errors: {
    type: Object,
    required: true,
  },
  // Префикс ключей ошибок: "agreement_parties.0" или "agreement_parties.0.data.attorney.person"
  errorPrefix: {
    type: String,
    required: true,
  },
  // Идёт поиск по ИИН
  iinLoading: {
    type: Boolean,
    default: false,
  },
});

const uid = uniqueId("person");
const { hasError, errorText } = useFieldError(toRef(props, "errors"));
const key = (field) => `${props.errorPrefix}.${field}`;

// ИИН в правильном формате, но отклонён сервером (совпадает с другой стороной) —
// показываем причину сервера, а не «неверный формат»
const iinError = computed(() => {
  const serverErrors = props.errors?.[key("iin")];

  if (serverErrors && /^\d{12}$/.test(String(props.person.iin || ""))) {
    return serverErrors[0];
  }

  return errorText(key("iin"), props.person.iin, "form.iin");
});

const nameFields = [
  { name: "last_name", base: "form.last_name" },
  { name: "first_name", base: "form.name" },
  { name: "given_name", base: "form.given_name" },
];
</script>
