<template>
  <!-- ИИН и телефон — в одной строке; слот extra — для поля рядом (например, должности) -->
  <!-- Каждое поле — отдельный компонент: при вводе перерисовывается только оно -->
  <div class="col-span-12 sm:col-span-6 lg:col-span-4">
    <formField
      :target="props.person"
      field="iin"
      :id="`${uid}-iin`"
      icon="ph ph-identification-card"
      base="form.iin"
      :errors="props.errors"
      :errorKey="key('iin')"
      :serverErrorWhen="isFullIin"
      mask="############"
      inputmode="numeric"
      autocomplete="off"
      :loading="iinLoading"
      :loadingLabel="$t('pages.documents.iin_search.searching')"
    />
  </div>

  <div class="col-span-12 sm:col-span-6 lg:col-span-4">
    <formField
      :target="props.person.data"
      field="phone"
      :id="`${uid}-phone`"
      icon="ph ph-phone"
      base="form.phone"
      :errors="props.errors"
      :errorKey="key('data.phone')"
      mask="+7 (###) ###-####"
      type="tel"
      inputmode="tel"
      autocomplete="off"
      placeholder="+7 (___) ___-____"
    />
  </div>

  <slot name="extra" />

  <div
    v-for="field in nameFields"
    :key="field.name"
    class="col-span-12 sm:col-span-6 lg:col-span-4"
  >
    <formField
      :target="props.person"
      :field="field.name"
      :id="`${uid}-${field.name}`"
      icon="ph ph-user"
      :base="field.base"
      :errors="props.errors"
      :errorKey="key(field.name)"
    />
  </div>

  <p class="col-span-12 party-subtitle">
    <i class="ph ph-map-pin" aria-hidden="true"></i>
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
import addressFields from "./addressFields.vue";
import formField from "../ui/formField.vue";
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
const key = (field) => `${props.errorPrefix}.${field}`;

// ИИН в правильном формате, но отклонён сервером (совпадает с другой стороной) —
// показываем причину сервера, а не «неверный формат»
const isFullIin = (value) => /^\d{12}$/.test(String(value || ""));

const nameFields = [
  { name: "last_name", base: "form.last_name" },
  { name: "first_name", base: "form.name" },
  { name: "given_name", base: "form.given_name" },
];
</script>
