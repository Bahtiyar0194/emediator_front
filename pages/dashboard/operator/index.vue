<template>
  <div class="col-span-12">
    <div class="custom-grid">
      <div class="col-span-12">
        <h1 class="dashboard-title">{{ $t("pages.operator.title") }}</h1>
        <p class="mb-0 mt-1 text-sm text-inactive">{{ $t("pages.operator.description") }}</p>
      </div>

      <div v-if="loading" class="col-span-12 py-8">
        <loader :className="'overlay !relative'" :showPendingText="true" :pendingText="$t('loading')" />
      </div>

      <div v-else-if="loadError" class="col-span-12">
        <alert :className="'danger'">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <p class="mb-0" role="alert"><b>{{ $t("pages.operator.load_error") }}</b></p>
            <button type="button" class="btn btn-sm btn-light" @click="load">
              <i class="ph ph-arrows-clockwise" aria-hidden="true"></i>
              {{ $t("pages.auth.sign.retry") }}
            </button>
          </div>
        </alert>
      </div>

      <form v-else ref="formElement" class="col-span-12 flex flex-col gap-4 lg:gap-6" novalidate @submit.prevent="save">
        <section v-for="group in GROUPS" :key="group.key" class="card cabinet-card">
          <h2 class="cabinet-title">{{ $t(`pages.operator.groups.${group.key}`) }}</h2>
          <p v-if="group.hint" class="field-hint">
            <i class="ph ph-info" aria-hidden="true"></i>
            {{ $t(`pages.operator.hints.${group.key}`) }}
          </p>
          <div class="custom-grid" :class="{ 'mt-5': group.hint }">
            <div v-for="item in group.fields" :key="item.field" class="col-span-12" :class="{ 'md:col-span-6': !item.wide }">
              <formField
                :id="`${uid}-${item.field}`"
                :target="form"
                :field="item.field"
                :errors="errors"
                :errorKey="item.field"
                :base="`pages.operator.form.${item.field}`"
                :serverErrorWhen="() => true"
                :icon="item.icon"
                :mask="item.mask"
                :type="item.type"
                :inputmode="item.inputmode"
                autocomplete="off"
              />
            </div>
          </div>
        </section>

        <div class="flex flex-wrap items-center gap-3">
          <button type="submit" class="btn btn-primary" :disabled="busy || !dirty">
            <i class="ph" :class="busy ? 'ph-spin ph-spinner-gap' : 'ph-check'" aria-hidden="true"></i>
            {{ $t("save") }}
          </button>
          <button v-if="dirty" type="button" class="btn btn-light" :disabled="busy" @click="reset">
            {{ $t("pages.operator.reset") }}
          </button>
          <span v-else-if="updatedAt" class="text-sm text-inactive">
            {{ $t("pages.operator.updated_at", { date: formatDateTime(updatedAt, locale) }) }}
          </span>
        </div>
      </form>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from "vue";
import alert from "../../../components/ui/alert.vue";
import formField from "../../../components/ui/formField.vue";
import loader from "../../../components/ui/loader.vue";
import { formatDateTime } from "../../../utils/formatDate";
import { phoneDigits } from "../../../utils/phone";
import { uniqueId } from "../../../utils/uniqueId";

const { $axiosPlugin, $contacts } = useNuxtApp();
const { t, localeProperties } = useI18n();
const toast = useToast();

definePageMeta({
  layout: "dashboard",
  middleware: ["sanctum:auth"],
});

useHead({
  title: computed(() => t("pages.operator.title")),
  meta: [{ name: "description", content: computed(() => t("site.description")) }],
});

const USER = "ph ph-user";
const NAME = "ph ph-briefcase";
const PIN = "ph ph-map-pin";
const BANK = "ph ph-bank";

const GROUPS = [
  {
    key: "owner",
    hint: true,
    fields: [
      { field: "owner_name", icon: USER },
      { field: "owner_short", icon: USER },
      { field: "iin", icon: "ph ph-identification-card", mask: "############", inputmode: "numeric", wide: true },
      { field: "legal_name_ru", icon: NAME },
      { field: "legal_name_kk", icon: NAME },
      { field: "legal_name_full_ru", icon: NAME },
      { field: "legal_name_full_kk", icon: NAME },
    ],
  },
  {
    key: "contacts",
    fields: [
      { field: "phone", icon: "ph ph-device-mobile", mask: "+7 (###) ###-####", type: "tel", inputmode: "tel" },
      { field: "email", icon: "ph ph-at", type: "email", inputmode: "email" },
    ],
  },
  {
    key: "address",
    hint: true,
    fields: [
      { field: "legal_address_ru", icon: PIN, wide: true },
      { field: "legal_address_kk", icon: PIN, wide: true },
      { field: "fact_address_ru", icon: PIN, wide: true },
      { field: "fact_address_kk", icon: PIN, wide: true },
      { field: "city_ru", icon: PIN },
      { field: "city_kk", icon: PIN },
      { field: "street_ru", icon: PIN },
      { field: "street_kk", icon: PIN },
      { field: "postal_code", icon: "ph ph-envelope-simple", mask: "######", inputmode: "numeric" },
      { field: "map_link", icon: "ph ph-link", type: "url", inputmode: "url" },
    ],
  },
  {
    key: "bank",
    hint: true,
    fields: [
      { field: "bank_name_ru", icon: BANK },
      { field: "bank_name_kk", icon: BANK },
      { field: "bank_iik", icon: "ph ph-credit-card" },
      { field: "bank_bik", icon: "ph ph-hash" },
      { field: "vat_percent", icon: "ph ph-percent", inputmode: "decimal" },
    ],
  },
];
const FIELDS = GROUPS.flatMap((group) => group.fields.map((item) => item.field));

const uid = uniqueId("operator");
const locale = computed(() => localeProperties.value.code);
const formElement = ref(null);
const form = reactive({});
const saved = ref({});
const errors = ref({});
const updatedAt = ref(null);
const loading = ref(true); // до первого ответа: запрос идёт только из браузера
const loadError = ref(false);
const busy = ref(false);

// Маска меняет вид телефона при открытии формы — это не правка: сравниваем цифры
const comparable = (values) =>
  JSON.stringify(FIELDS.map((field) => (field === "phone" ? phoneDigits(values[field]) : String(values[field] ?? "").trim())));
const dirty = computed(() => !loading.value && comparable(form) !== comparable(saved.value));

const reset = () => {
  Object.assign(form, saved.value);
  errors.value = {};
};

const apply = (data) => {
  saved.value = Object.fromEntries(FIELDS.map((field) => [field, String(data.details[field] ?? "")]));
  updatedAt.value = data.updated_at;
  reset();
};

// Поле начали исправлять — его ошибка больше не нужна
watch(
  () => ({ ...form }),
  (values, before) => {
    const rest = Object.entries(errors.value).filter(([field]) => values[field] === before[field]);
    if (rest.length < Object.keys(errors.value).length) errors.value = Object.fromEntries(rest);
  },
);

const load = async () => {
  loading.value = true;
  loadError.value = false;

  try {
    apply((await $axiosPlugin.get("/operator")).data);
  } catch {
    loadError.value = true;
  } finally {
    loading.value = false;
  }
};

onMounted(load);

const save = async () => {
  if (busy.value || !dirty.value) return;
  busy.value = true;
  errors.value = {};

  try {
    const { data } = await $axiosPlugin.post("/operator", { ...form, lang: locale.value });
    apply(data);
    Object.assign($contacts, data.contacts); // в этой вкладке новые данные видны сразу
    toast.success({ title: t("pages.operator.saved") });
  } catch (err) {
    const response = err?.response;

    if (response?.status === 422) {
      // Подпись поля заменяется ошибкой: у пустого поля оставляем его название
      errors.value = Object.fromEntries(
        Object.entries(response.data).map(([field, messages]) => [
          field,
          String(form[field] ?? "").trim() ? messages : [t("pages.operator.required", { field: t(`pages.operator.form.${field}.title`) })],
        ]),
      );
      toast.error({ title: t("pages.profile.form.check_fields") });
      await nextTick();
      formElement.value?.querySelector(".label-error")?.scrollIntoView({ behavior: "smooth", block: "center" });
    } else {
      toast.error({ title: response?.data?.message || t("an_error_occurred") });
    }
  } finally {
    busy.value = false;
  }
};

/* ---------- Несохранённые изменения ---------- */

const warnBeforeUnload = (event) => event.preventDefault();

watch(dirty, (value) => {
  if (value) window.addEventListener("beforeunload", warnBeforeUnload);
  else window.removeEventListener("beforeunload", warnBeforeUnload);
});

onBeforeUnmount(() => window.removeEventListener("beforeunload", warnBeforeUnload));

onBeforeRouteLeave(() => {
  if (dirty.value) return window.confirm(t("pages.operator.leave_confirm"));
});
</script>
