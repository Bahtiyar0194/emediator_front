<template>
  <form ref="formElement" class="custom-grid mt-4" novalidate @submit.prevent="submit">
    <div class="col-span-12"><b>{{ $t("pages.profile.form.contacts") }}</b></div>

    <div class="col-span-12 md:col-span-6">
      <formField v-bind="common" :id="`${uid}-phone`" field="phone" errorKey="phone" base="form.phone"
        icon="pi pi-mobile" mask="+7 (###) ###-####" type="tel" inputmode="tel" autocomplete="tel" />
    </div>
    <div class="col-span-12 md:col-span-6">
      <formField v-bind="common" :id="`${uid}-email`" field="email" errorKey="email" base="pages.profile.form.email"
        icon="pi pi-at" type="email" inputmode="email" autocomplete="email" />
    </div>

    <div v-for="(level, index) in selections" :key="index" class="col-span-12 md:col-span-6">
      <div class="form-group-border select active label-active">
        <i class="pi pi-map-marker" aria-hidden="true"></i>
        <select :id="`${uid}-location-${index}`" v-model="level.selectedId" @change="onSelect(index)">
          <option disabled value="">{{ $t("form.select_a_point") }}</option>
          <option v-for="option in level.options" :key="option.location_id" :value="option.location_id">
            {{ option.location_name }}
          </option>
        </select>
        <label
          :for="`${uid}-location-${index}`"
          :class="{ 'label-error': errors.location_id && index === selections.length - 1 }"
        >
          {{ $t(index === 0 ? "pages.profile.form.region" : "pages.profile.form.city") }}
        </label>
      </div>
    </div>

    <div class="col-span-12 mt-2"><b>{{ $t("pages.profile.form.association") }}</b></div>

    <div class="col-span-12">
      <formField v-bind="common" :id="`${uid}-short`" field="association_name_short" errorKey="association_name_short"
        base="pages.documents.mediator.association_name_short" icon="pi pi-building-columns" />
    </div>
    <div class="col-span-12">
      <formField v-bind="common" :id="`${uid}-full`" field="association_name_full" errorKey="association_name_full"
        base="pages.documents.mediator.association_name_full" icon="pi pi-building-columns" />
    </div>
    <div class="col-span-12">
      <formField v-bind="common" :id="`${uid}-registry`" field="registry_url" errorKey="registry_url"
        base="pages.profile.form.registry_url" icon="pi pi-link" type="url" inputmode="url" />
      <p class="field-hint mt-1.5">
        <i class="pi pi-info-circle" aria-hidden="true"></i>
        {{ $t("pages.profile.form.registry_hint") }}
      </p>
    </div>

    <div class="col-span-12 mt-2"><b>{{ $t("pages.profile.form.certificate") }}</b></div>

    <div class="col-span-12 md:col-span-6">
      <formField v-bind="common" :id="`${uid}-cert-num`" field="cert_num" errorKey="cert_num"
        base="pages.documents.mediator.cert_num" icon="pi pi-hashtag" />
    </div>
    <div class="col-span-12 md:col-span-6">
      <formField v-bind="common" :id="`${uid}-cert-date`" field="cert_date" errorKey="cert_date"
        base="pages.documents.mediator.cert_date" icon="pi pi-calendar" type="date" />
    </div>

    <!-- Скан сертификата -->
    <div class="col-span-12">
      <div class="cabinet-file" :class="{ invalid: errors.certificate }">
        <i class="pi pi-file text-xl" aria-hidden="true"></i>
        <div class="min-w-0 flex-1">
          <p class="mb-0 break-words">
            {{ file?.name || $t(hasCertificate ? "pages.profile.form.file_attached" : "pages.profile.form.file_none") }}
          </p>
          <p class="mb-0 text-xs" :class="errors.certificate ? 'text-danger' : 'text-inactive'" :role="errors.certificate ? 'alert' : null">
            {{ errors.certificate?.[0] || $t("pages.profile.form.file_hint") }}
          </p>
        </div>
        <button v-if="hasCertificate && !file" type="button" class="btn btn-sm btn-light" @click="$emit('viewCertificate')">
          {{ $t("pages.profile.form.file_view") }}
        </button>
        <button type="button" class="btn btn-sm btn-light" @click="fileInput?.click()">
          <i class="pi pi-upload" aria-hidden="true"></i>
          {{ $t(file || hasCertificate ? "pages.profile.form.file_replace" : "pages.profile.form.file_choose") }}
        </button>
        <input ref="fileInput" type="file" accept="application/pdf,image/jpeg,image/png" class="hidden" tabindex="-1"
          :aria-label="$t('pages.profile.form.certificate')" @change="chooseFile" />
      </div>
    </div>

    <!-- Языки и виды дел -->
    <fieldset v-for="group in groups" :key="group.field" class="col-span-12 mt-2">
      <legend class="mb-2">
        <b>{{ $t(`pages.profile.fields.${group.field}`) }}</b>
        <span v-if="errors[group.field]" class="block text-xs text-danger" role="alert">
          {{ $t("pages.profile.form.choose_one") }}
        </span>
      </legend>
      <div class="flex flex-wrap gap-2">
        <label v-for="option in group.options" :key="option" class="cabinet-chip" :class="{ active: form[group.field].includes(option) }">
          <input v-model="form[group.field]" type="checkbox" class="sr-only" :value="option" />
          <i class="pi" :class="form[group.field].includes(option) ? 'pi-check' : 'pi-plus'" aria-hidden="true"></i>
          {{ $t(`pages.profile.${group.field}.${option}`) }}
        </label>
      </div>
    </fieldset>

    <div class="col-span-12 mt-2">
      <div class="form-group-border active">
        <i class="pi pi-user" aria-hidden="true"></i>
        <textarea :id="`${uid}-about`" v-model="form.about" rows="4" maxlength="1000" placeholder=" "></textarea>
        <label :for="`${uid}-about`" :class="{ 'label-error': errors.about }">{{ $t("pages.profile.form.about") }}</label>
      </div>
      <p class="field-hint mt-1.5">
        <i class="pi pi-info-circle" aria-hidden="true"></i>
        {{ $t("pages.profile.form.about_hint", { count: form.about.length }) }}
      </p>
    </div>

    <div class="col-span-12 flex flex-col items-start gap-2">
      <label class="custom-checkbox cabinet-consent">
        <input v-model="form.consent" type="checkbox" />
        <span :class="{ error: errors.consent }">{{ $t("pages.profile.form.consent") }}</span>
      </label>
      <button v-if="openPolicy" type="button" class="cabinet-link" @click="openPolicy">
        {{ $t("pages.privacy-policy.title") }}
      </button>
    </div>

    <div class="col-span-12">
      <div class="btn-wrap">
        <button type="submit" class="btn btn-primary" :disabled="busy">
          <i class="pi" :class="busy ? 'pi-spin pi-spinner' : 'pi-send'" aria-hidden="true"></i>
          {{ $t("pages.profile.form.submit") }}
        </button>
        <button v-if="cancellable" type="button" class="btn btn-light" :disabled="busy" @click="$emit('cancel')">
          {{ $t("pages.profile.form.cancel") }}
        </button>
      </div>
    </div>
  </form>
</template>

<script setup>
import { computed, inject, nextTick, reactive, ref, toRef, watch } from "vue";
import formField from "../ui/formField.vue";
import { shrinkPhoto } from "../../utils/imageFile";
import { uniqueId } from "../../utils/uniqueId";

const props = defineProps({
  // Чем заполнить форму: заявка на доработке или действующие данные с контактами
  initial: { type: Object, required: true },
  profile: { type: Object, required: true },
  hasCertificate: { type: Boolean, default: false },
  cancellable: { type: Boolean, default: false },
});
const emit = defineEmits(["saved", "cancel", "dirty", "stale", "viewCertificate"]);

const MAX_FILE_BYTES = 5 * 1024 * 1024;

const { $axiosPlugin } = useNuxtApp();
const { t, localeProperties } = useI18n();
const toast = useToast();
const openPolicy = inject("openPolicyModal", null);

const uid = uniqueId("mediator-form");
const formElement = ref(null);
const fileInput = ref(null);
const file = ref(null);
const errors = ref({});
const busy = ref(false);

const initial = props.initial;
const form = reactive({
  phone: initial.phone || "",
  email: initial.email || "",
  association_name_short: initial.association_name_short || "",
  association_name_full: initial.association_name_full || "",
  registry_url: initial.registry_url || "",
  cert_num: initial.cert_num || "",
  cert_date: initial.cert_date || "",
  languages: [...(initial.languages || [])],
  specializations: [...(initial.specializations || [])],
  about: initial.about || "",
  consent: false,
});

const location = ref({ id: initial.location_id || null, is_district: false });
const { selections, onSelect } = useLocationSelect({
  treeRef: toRef(props.profile, "locations"),
  modelRef: location,
});

const groups = computed(() => [
  { field: "languages", options: props.profile.languages },
  { field: "specializations", options: props.profile.specializations },
]);

// Заполнено, но отклонено сервером — показываем его пояснение
const filled = (value) => Boolean(String(value || "").trim());
const common = computed(() => ({ target: form, errors: errors.value, serverErrorWhen: filled }));

// Есть что терять при уходе со страницы. Маска телефона может переписать значение сама,
// поэтому сравниваем только цифры
const snapshot = () =>
  JSON.stringify({ ...form, phone: form.phone.replace(/\D/g, ""), location: location.value.id });
const pristine = snapshot();
watch([form, location, file], () => emit("dirty", Boolean(file.value) || snapshot() !== pristine), { deep: true });

const chooseFile = async (event) => {
  const chosen = event.target.files?.[0];
  event.target.value = "";
  if (!chosen) return;

  let prepared = chosen;
  try {
    prepared = await shrinkPhoto(chosen);
  } catch {
    /* не картинка — сервер проверит содержимое и ответит понятной ошибкой */
  }

  if (prepared.size > MAX_FILE_BYTES) {
    errors.value = { ...errors.value, certificate: [t("pages.profile.form.file_too_big")] };
    return;
  }

  file.value = prepared;
  const { certificate, ...rest } = errors.value;
  errors.value = rest;
};

const submit = async () => {
  if (busy.value) return;
  busy.value = true;
  errors.value = {};

  const body = new FormData();
  body.append("lang", localeProperties.value.code);
  body.append("consent", form.consent ? "1" : "0");
  body.append("location_id", location.value.id || "");

  for (const field of ["phone", "email", "association_name_short", "association_name_full", "registry_url", "cert_num", "cert_date", "about"]) {
    body.append(field, form[field]);
  }
  for (const field of ["languages", "specializations"]) {
    form[field].forEach((value) => body.append(`${field}[]`, value));
  }
  if (file.value) body.append("certificate", file.value, file.value.name);

  try {
    await $axiosPlugin.post("/cabinet/application", body);
    emit("dirty", false);
    toast.success({ title: t("pages.profile.form.sent") });
    emit("saved");
  } catch (err) {
    const response = err?.response;

    if (response?.status === 413) {
      errors.value = { certificate: [t("pages.profile.form.file_too_big")] };
    } else if (response?.status === 422 && !response.data?.message) {
      errors.value = response.data;
      toast.error({ title: t("pages.profile.form.check_fields") });
    } else {
      toast.error({ title: response?.data?.message || t("an_error_occurred") });
      // Заявка уже отправлена (например, в другой вкладке) — показываем её
      if (response?.status === 422) emit("stale");
    }

    await nextTick();
    formElement.value
      ?.querySelector(".label-error, .invalid, .text-danger, .error")
      ?.scrollIntoView({ behavior: "smooth", block: "center" });
  } finally {
    busy.value = false;
  }
};
</script>
