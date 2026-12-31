<template>
  <!-- Пакеты подписей, которые медиатор видит в окне покупки.
       Цена в уже созданных заказах не меняется — заказ хранит свою копию -->
  <div class="flex flex-col gap-3">
    <p class="text-sm text-inactive mb-0">{{ $t("pages.orders.packages.hint") }}</p>

    <!-- Ни одного показываемого пакета — медиаторы не могут купить подписи -->
    <alert v-if="loaded && !hasVisiblePackage" :className="'danger'">
      <p class="mb-0 text-left" role="alert">
        <i class="ph ph-warning" aria-hidden="true"></i>
        {{ $t("pages.orders.packages.none_visible") }}
      </p>
    </alert>

    <div v-if="loading && !rows.length" class="py-8">
      <loader :className="'overlay !relative'" :showPendingText="true" :pendingText="$t('loading')" />
    </div>

    <alert v-else-if="loadError" :className="'danger'">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <p class="mb-0" role="alert"><b>{{ $t("pages.orders.packages.load_error") }}</b></p>
        <button type="button" class="btn btn-sm btn-light" @click="load">
          <i class="ph ph-arrows-clockwise"></i>
          {{ $t("pages.auth.sign.retry") }}
        </button>
      </div>
    </alert>

    <form
      v-for="row in rows"
      :key="row.key"
      class="packages-row"
      :class="{ dirty: isDirty(row) }"
      novalidate
      @submit.prevent="save(row)"
    >
      <div class="packages-field">
        <div class="form-group-border active">
          <i class="ph ph-note-pencil" aria-hidden="true"></i>
          <input
            :id="`pkg-sig-${row.key}`"
            v-model.number="row.signatures"
            type="number"
            inputmode="numeric"
            min="1"
            max="1000"
            step="1"
            placeholder=" "
            :aria-invalid="Boolean(row.errors.signatures)"
            :aria-describedby="row.errors.signatures ? `pkg-sig-err-${row.key}` : undefined"
          />
          <label :for="`pkg-sig-${row.key}`">{{ $t("pages.orders.packages.signatures") }}</label>
        </div>
        <p v-if="row.errors.signatures" :id="`pkg-sig-err-${row.key}`" class="packages-error">
          {{ row.errors.signatures[0] }}
        </p>
      </div>

      <div class="packages-field">
        <div class="form-group-border active">
          <i class="ph ph-wallet" aria-hidden="true"></i>
          <input
            :id="`pkg-price-${row.key}`"
            v-model.number="row.price"
            type="number"
            inputmode="numeric"
            min="0"
            step="1"
            placeholder=" "
            :aria-invalid="Boolean(row.errors.price)"
            :aria-describedby="row.errors.price ? `pkg-price-err-${row.key}` : undefined"
          />
          <label :for="`pkg-price-${row.key}`">{{ $t("pages.orders.packages.price") }}</label>
        </div>
        <p v-if="row.errors.price" :id="`pkg-price-err-${row.key}`" class="packages-error">
          {{ row.errors.price[0] }}
        </p>
      </div>

      <span class="packages-unit">
        {{
          row.signatures > 0 && row.price >= 0
            ? $t("billing.order.per_signature", { price: money(Math.round(row.price / row.signatures)) })
            : "—"
        }}
      </span>

      <!-- Переключатели: состояние видно по цвету, иконке и тексту; у сохранённого пакета
           применяются сразу, без «Сохранить» -->
      <div class="packages-flags">
        <button
          type="button"
          class="packages-toggle"
          :class="row.is_active ? 'on' : 'off'"
          :aria-pressed="row.is_active"
          :disabled="row.busy"
          :title="$t(row.is_active ? 'pages.orders.packages.visible_hint' : 'pages.orders.packages.hidden_hint')"
          @click="toggleFlag(row, 'is_active', !row.is_active)"
        >
          <i class="ph" :class="row.is_active ? 'ph-eye' : 'ph-eye-slash'" aria-hidden="true"></i>
          {{ $t(row.is_active ? "pages.orders.packages.visible" : "pages.orders.packages.hidden") }}
        </button>

        <button
          type="button"
          class="packages-toggle"
          :class="row.is_recommended ? 'on popular' : 'off'"
          :aria-pressed="row.is_recommended"
          :disabled="row.busy || row.is_recommended"
          :title="$t('pages.orders.packages.recommended_hint')"
          @click="toggleFlag(row, 'is_recommended', true)"
        >
          <i :class="row.is_recommended ? 'ph-duotone ph-star icon-filled' : 'ph ph-star'" aria-hidden="true"></i>
          {{ $t(row.is_recommended ? "pages.orders.packages.recommended" : "pages.orders.packages.make_recommended") }}
        </button>
      </div>

      <div class="packages-actions">
        <span v-if="row.id && isDirty(row)" class="packages-unsaved">{{ $t("pages.orders.packages.unsaved") }}</span>
        <button type="submit" class="btn btn-sm btn-primary" :disabled="row.busy || !isDirty(row)">
          <i class="ph" :class="row.busy ? 'ph-spin ph-spinner-gap' : 'ph-check'"></i>
          {{ $t("save") }}
        </button>
        <button
          type="button"
          class="btn btn-sm btn-light"
          :disabled="row.busy"
          :title="$t('delete')"
          :aria-label="$t('delete')"
          @click="remove(row)"
        >
          <i class="ph ph-trash"></i>
        </button>
      </div>
    </form>

    <div>
      <button type="button" class="btn btn-light" @click="addRow">
        <i class="ph ph-plus"></i>
        {{ $t("pages.orders.packages.add") }}
      </button>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import alert from "../ui/alert.vue";
import loader from "../ui/loader.vue";

// Есть ли несохранённые правки — страница спросит перед уходом
const emit = defineEmits(["dirty"]);

const { $axiosPlugin } = useNuxtApp();
const { t, localeProperties } = useI18n();
const toast = useToast();

const rows = ref([]);
const loading = ref(false);
const loaded = ref(false);
const loadError = ref(false);
let nextKey = 1;

const money = (value) => `${new Intl.NumberFormat("ru-RU").format(value)} ₸`;

const snapshot = (pkg) => ({
  signatures: pkg.signatures,
  price: pkg.price,
  is_active: Boolean(pkg.is_active),
  is_recommended: Boolean(pkg.recommended),
});

// Строка формы: id = null — новый пакет, ещё не сохранён; saved — значения на сервере
const toRow = (pkg) => ({
  key: nextKey++,
  id: pkg.id ?? null,
  signatures: pkg.signatures ?? null,
  price: pkg.price ?? null,
  is_active: pkg.id ? Boolean(pkg.is_active) : true,
  is_recommended: Boolean(pkg.recommended),
  saved: pkg.id ? snapshot(pkg) : null,
  busy: false,
  errors: {},
});

// Правки в числе подписей и цене (флаги сохраняются сразу и сюда не входят)
const isDirty = (row) =>
  !row.saved || row.signatures !== row.saved.signatures || row.price !== row.saved.price;

const hasUnsaved = computed(() => rows.value.some(isDirty));
const hasVisiblePackage = computed(() => rows.value.some((row) => row.saved?.is_active));

watch(hasUnsaved, (value) => emit("dirty", value), { immediate: true });

/**
 * Обновить строки ответом сервера, не теряя чужих несохранённых правок:
 * у изменённых строк (кроме только что сохранённой) остаются введённые числа,
 * обновляются только сохранённые значения и флаги.
 */
const setRows = (packages, savedRowKey = null) => {
  const byId = new Map(rows.value.filter((row) => row.id).map((row) => [row.id, row]));
  const drafts = rows.value.filter((row) => !row.id && row.key !== savedRowKey);

  rows.value = [
    ...packages.map((pkg) => {
      const existing = byId.get(pkg.id);

      if (existing && existing.key !== savedRowKey && isDirty(existing)) {
        existing.saved = snapshot(pkg);
        existing.is_active = Boolean(pkg.is_active);
        existing.is_recommended = Boolean(pkg.recommended);
        return existing;
      }

      return toRow(pkg);
    }),
    ...drafts,
  ];
};

const load = async () => {
  loading.value = true;
  loadError.value = false;

  try {
    setRows((await $axiosPlugin.get("/billing/packages")).data.packages);
    loaded.value = true;
  } catch {
    loadError.value = true;
  } finally {
    loading.value = false;
  }
};

onMounted(load);

// Закрытие вкладки или перезагрузка с несохранёнными правками
const beforeUnload = (event) => {
  if (!hasUnsaved.value) return;
  event.preventDefault();
  event.returnValue = "";
};
onMounted(() => window.addEventListener("beforeunload", beforeUnload));
onBeforeUnmount(() => window.removeEventListener("beforeunload", beforeUnload));

const addRow = async () => {
  const row = toRow({});
  rows.value.push(row);
  await nextTick();
  document.getElementById(`pkg-sig-${row.key}`)?.focus();
};

const payload = (row, overrides = {}) => ({
  signatures: row.signatures,
  price: row.price,
  is_active: row.is_active,
  is_recommended: row.is_recommended,
  lang: localeProperties.value.code,
  ...overrides,
});

const save = async (row) => {
  row.busy = true;
  row.errors = {};

  try {
    const res = await $axiosPlugin.post(row.id ? `/billing/packages/${row.id}` : "/billing/packages", payload(row));
    setRows(res.data.packages, row.key);
    toast.success({ title: t("pages.orders.packages.saved") });
  } catch (err) {
    if (err?.response?.status === 422) {
      row.errors = err.response.data || {};
    } else {
      toast.error({ title: t("an_error_occurred") });
    }
  } finally {
    row.busy = false;
  }
};

// Флаг у сохранённого пакета — сразу на сервер, с сохранёнными числами (несохранённые правки не трогаем)
const toggleFlag = async (row, flag, value) => {
  row[flag] = value;
  if (!row.id) return;

  if (flag === "is_recommended") {
    rows.value.forEach((item) => item !== row && (item.is_recommended = false));
  }

  row.busy = true;

  try {
    const res = await $axiosPlugin.post(
      `/billing/packages/${row.id}`,
      payload(row, { signatures: row.saved.signatures, price: row.saved.price }),
    );
    setRows(res.data.packages);
    toast.success({ title: t("pages.orders.packages.saved") });
  } catch {
    toast.error({ title: t("an_error_occurred") });
    load();
  } finally {
    row.busy = false;
  }
};

const remove = async (row) => {
  if (!row.id) {
    rows.value = rows.value.filter((item) => item !== row);
    return;
  }

  if (!window.confirm(t("pages.orders.packages.delete_confirm", { count: row.saved.signatures }))) return;

  row.busy = true;

  try {
    const res = await $axiosPlugin.post(`/billing/packages/${row.id}/delete`);
    rows.value = rows.value.filter((item) => item !== row);
    setRows(res.data.packages);
  } catch {
    row.busy = false;
    toast.error({ title: t("an_error_occurred") });
  }
};
</script>
