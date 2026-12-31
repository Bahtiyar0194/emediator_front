<template>
  <div class="col-span-12">
    <div class="custom-grid">
      <!-- Заголовок и месяц отчёта -->
      <div class="col-span-12 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 class="dashboard-title">{{ $t("pages.reports.mediators.title") }}</h1>
          <p class="mb-0 mt-1 text-sm text-inactive">{{ $t("pages.reports.mediators.description") }}</p>
        </div>

        <div class="flex items-center gap-3 w-full sm:w-auto">
          <!-- Новый месяц грузится — видно, что цифры ниже ещё прежние -->
          <span v-if="pending && report" class="report-updating" role="status">
            <i class="ph ph-spin ph-spinner-gap" aria-hidden="true"></i>
            {{ $t("pages.reports.updating") }}
          </span>
          <div class="form-group-border select active label-active report-month">
            <i class="ph ph-calendar-blank" aria-hidden="true"></i>
            <select :id="`${uid}-month`" v-model="month" :disabled="pending && !report">
              <option v-for="option in monthOptions" :key="option" :value="option">
                {{ formatMonth(option, locale) }}
              </option>
            </select>
            <label :for="`${uid}-month`">{{ $t("pages.reports.month") }}</label>
          </div>
        </div>
      </div>

      <!-- Первая загрузка -->
      <div v-if="pending && !report" class="col-span-12 py-8">
        <loader :className="'overlay !relative'" :showPendingText="true" :pendingText="$t('loading')" />
      </div>

      <!-- Сбой загрузки -->
      <div v-else-if="loadError" class="col-span-12">
        <alert :className="'danger'">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <p class="mb-0" role="alert"><b>{{ $t("pages.reports.load_error") }}</b></p>
            <button type="button" class="btn btn-sm btn-light" @click="load">
              <i class="ph ph-arrows-clockwise"></i>
              {{ $t("pages.auth.sign.retry") }}
            </button>
          </div>
        </alert>
      </div>

      <template v-else-if="report">
        <div class="col-span-12 report-body" :class="{ loading: pending }" :aria-busy="pending ? 'true' : null">
          <div class="custom-grid">
            <!-- Месяц ещё идёт: цифры неполные, сравнение — с тем же периодом прошлого месяца -->
            <div v-if="report.in_progress" class="col-span-12">
              <p class="field-hint mb-0">
                <i class="ph ph-clock" aria-hidden="true"></i>
                {{ $t("pages.reports.in_progress", { date: formatDay(report.as_of, locale) }) }}
              </p>
            </div>

            <!-- Показатели месяца -->
            <div class="col-span-12 report-kpis">
              <div class="report-kpi">
                <p class="report-kpi-label">{{ $t("pages.reports.kpi.signed") }}</p>
                <p class="report-kpi-value">{{ summary.signed }}</p>
                <p class="report-kpi-sub">
                  <span class="report-kpi-delta">
                    <i
                      class="ph"
                      :class="signedDelta > 0 ? 'ph-arrow-up' : signedDelta < 0 ? 'ph-arrow-down' : 'ph-equals'"
                      aria-hidden="true"
                    ></i>
                    {{ deltaText }}
                  </span>
                  <span>{{ $t("pages.reports.kpi.created", { count: summary.created }) }}</span>
                </p>
              </div>

              <div class="report-kpi">
                <p class="report-kpi-label">{{ $t("pages.reports.kpi.active") }}</p>
                <p class="report-kpi-value">
                  {{ summary.active }}
                  <span class="report-kpi-of">{{ ofTotal(summary.active, summary.mediators) }}</span>
                </p>
                <p class="report-kpi-sub">{{ $t("pages.reports.kpi.active_hint") }}</p>
              </div>

              <div class="report-kpi">
                <p class="report-kpi-label">{{ $t("pages.reports.kpi.retention") }}</p>
                <p class="report-kpi-value">
                  <template v-if="summary.active_prev">
                    {{ summary.retained }}
                    <span class="report-kpi-of">{{ ofTotal(summary.retained, summary.active_prev) }}</span>
                  </template>
                  <template v-else>—</template>
                </p>
                <p class="report-kpi-sub">{{ $t("pages.reports.kpi.retention_hint") }}</p>
              </div>

              <div class="report-kpi">
                <p class="report-kpi-label">{{ $t("pages.reports.kpi.activation") }}</p>
                <p class="report-kpi-value">
                  {{ summary.activated }}
                  <span class="report-kpi-of">{{ ofTotal(summary.activated, summary.mediators) }}</span>
                </p>
                <p class="report-kpi-sub">
                  <span>{{ $t("pages.reports.kpi.activation_hint") }}</span>
                  <span v-if="summary.new">{{ $t("pages.reports.kpi.new", { count: summary.new }) }}</span>
                </p>
              </div>
            </div>

            <!-- Динамика по месяцам (с первого месяца работы платформы, не больше 12) -->
            <div class="col-span-12">
              <div class="card p-4 sm:p-5">
                <h2 class="report-section-title">{{ $t("pages.reports.chart.title") }}</h2>
                <monthBarChart
                  :items="report.trend"
                  :columns="trendColumns"
                  :selected="report.month"
                  :title="$t('pages.reports.chart.title')"
                  :partialLabel="$t('pages.reports.chart.partial')"
                  :locale="locale"
                  @select="month = $event"
                />
              </div>
            </div>

            <!-- Объединения медиаторов -->
            <div class="col-span-12">
              <h2 class="report-section-title">{{ $t("pages.reports.associations.title") }}</h2>
              <div class="table table-striped table-sm">
                <table>
                  <thead>
                    <tr>
                      <th>{{ $t("pages.reports.associations.name") }}</th>
                      <th class="text-right">{{ $t("pages.reports.associations.mediators") }}</th>
                      <th class="text-right">{{ $t("pages.reports.associations.active") }}</th>
                      <th class="text-right">{{ $t("pages.reports.associations.activated") }}</th>
                      <th class="text-right">{{ $t("pages.reports.associations.signed") }}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="row in report.associations" :key="row.name">
                      <td>
                        <span class="font-medium">{{ row.name }}</span>
                        <!-- Полное название — строкой, а не подсказкой: на телефоне наведения нет -->
                        <span v-if="row.full_name && row.full_name !== row.name" class="block text-xs text-inactive">
                          {{ row.full_name }}
                        </span>
                      </td>
                      <td class="text-right tabular-nums">{{ row.mediators }}</td>
                      <td class="text-right tabular-nums">{{ row.active }}</td>
                      <td class="text-right tabular-nums">{{ row.activated }}</td>
                      <td class="text-right tabular-nums font-semibold">{{ row.signed_in_month }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <!-- Медиаторы -->
            <div class="col-span-12">
              <div class="flex flex-wrap items-center justify-between gap-3 mb-3">
                <h2 class="report-section-title mb-0">{{ $t("pages.reports.mediators.list") }}</h2>
                <div class="flex flex-wrap items-center gap-3">
                  <label class="custom-checkbox">
                    <input v-model="onlyActivated" type="checkbox" />
                    <span>{{ $t("pages.reports.mediators.only_activated") }}</span>
                  </label>
                  <button
                    type="button"
                    class="btn btn-light btn-sm"
                    :disabled="!sortedMediators.length"
                    @click="downloadCsv"
                  >
                    <i class="ph ph-download-simple"></i>
                    {{ $t("pages.reports.mediators.download") }}
                  </button>
                </div>
              </div>

              <template v-if="sortedMediators.length">
                <!-- Десктоп и планшет — таблица с сортировкой по колонкам -->
                <div class="table table-striped table-sm report-table">
                  <table>
                    <thead>
                      <tr>
                        <sortTableHead
                          v-for="head in mediatorHeads"
                          :key="head.keyName"
                          :title="head.title"
                          :keyName="head.keyName"
                          :sortKey="sortKey"
                          :sortDirection="sortDirection"
                          :sortType="head.sortType"
                          :sortHandler="noop"
                          @update:sortKey="sortKey = $event"
                          @update:sortDirection="sortDirection = $event"
                        />
                        <th><span class="sr-only">{{ $t("pages.reports.mediators.agreements") }}</span></th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr
                        v-for="row in sortedMediators"
                        :key="row.user_id"
                        :class="{ 'report-row-idle': !row.signed_total }"
                      >
                        <td>
                          <span class="font-medium">{{ fullName(row) }}</span>
                          <span v-if="!row.in_registry" class="report-tag">{{ $t("pages.reports.mediators.not_in_registry") }}</span>
                          <span class="block text-xs text-inactive">{{ row.association_short || "—" }}</span>
                        </td>
                        <td class="text-right tabular-nums font-semibold">{{ row.signed_in_month }}</td>
                        <td class="text-right tabular-nums">{{ row.created_in_month }}</td>
                        <td class="text-right tabular-nums">{{ row.signed_total }}</td>
                        <!-- Остаток в пакете; у администратора пакета нет — «—» -->
                        <td
                          class="text-right tabular-nums"
                          :class="balanceClass(row)"
                          :title="row.balance === null ? $t('pages.reports.mediators.balance_free') : null"
                        >
                          {{ row.balance ?? "—" }}
                        </td>
                        <td class="whitespace-nowrap">{{ formatDay(row.last_signed_at, locale) || "—" }}</td>
                        <td class="whitespace-nowrap">{{ formatDay(row.since, locale) || "—" }}</td>
                        <td class="text-right">
                          <nuxt-link
                            v-if="row.signed_total || row.created_in_month"
                            :to="agreementsLink(row)"
                            class="btn btn-light btn-sm btn-square"
                            :title="$t('pages.reports.mediators.agreements')"
                            :aria-label="`${$t('pages.reports.mediators.agreements')}: ${fullName(row)}`"
                          >
                            <i class="ph ph-arrow-right"></i>
                          </nuxt-link>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <!-- Телефон — карточки: таблица в 6 колонок не помещается -->
                <ul class="report-cards">
                  <li
                    v-for="row in sortedMediators"
                    :key="row.user_id"
                    class="report-card"
                    :class="{ 'report-row-idle': !row.signed_total }"
                  >
                    <div class="flex items-start justify-between gap-3">
                      <div class="min-w-0">
                        <p class="mb-0 font-medium">
                          {{ fullName(row) }}
                          <span v-if="!row.in_registry" class="report-tag">{{ $t("pages.reports.mediators.not_in_registry") }}</span>
                        </p>
                        <p class="mb-0 text-xs text-inactive">{{ row.association_short || "—" }}</p>
                      </div>
                      <nuxt-link
                        v-if="row.signed_total || row.created_in_month"
                        :to="agreementsLink(row)"
                        class="btn btn-light btn-sm btn-square shrink-0"
                        :aria-label="`${$t('pages.reports.mediators.agreements')}: ${fullName(row)}`"
                      >
                        <i class="ph ph-arrow-right"></i>
                      </nuxt-link>
                    </div>
                    <p class="report-card-stats">
                      <span><b>{{ row.signed_in_month }}</b> {{ $t("pages.reports.mediators.signed").toLowerCase() }}</span>
                      <span><b>{{ row.signed_total }}</b> {{ $t("pages.reports.mediators.total").toLowerCase() }}</span>
                      <span v-if="row.created_in_month">{{ $t("pages.reports.mediators.created") }}: {{ row.created_in_month }}</span>
                      <span v-if="row.balance !== null" :class="balanceClass(row)">
                        {{ $t("pages.reports.mediators.balance") }}: {{ row.balance }}
                      </span>
                    </p>
                    <p class="mb-0 text-xs text-inactive">
                      {{ $t("pages.reports.mediators.last") }}: {{ formatDay(row.last_signed_at, locale) || "—" }}
                    </p>
                  </li>
                </ul>
              </template>

              <alert v-else :className="'light'">
                <p class="mb-0">{{ $t("pages.reports.mediators.empty") }}</p>
              </alert>
            </div>
          </div>
        </div>
      </template>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from "vue";
import loader from "../../../components/ui/loader.vue";
import alert from "../../../components/ui/alert.vue";
import sortTableHead from "../../../components/ui/sortTableHead.vue";
import monthBarChart from "../../../components/reports/monthBarChart.vue";
import { formatDay, formatMonth } from "../../../utils/formatDate";
import { uniqueId } from "../../../utils/uniqueId";

const { $axiosPlugin } = useNuxtApp();
const { t, localeProperties } = useI18n();
const toast = useToast();

definePageMeta({
  layout: "dashboard",
  middleware: ["sanctum:auth"],
});

useHead({
  title: computed(() => t("pages.reports.mediators.title")),
  meta: [{ name: "description", content: computed(() => t("site.description")) }],
});

const uid = uniqueId("report");
const locale = computed(() => localeProperties.value.code);

const currentMonth = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
};

const previousMonth = (yearMonth) => {
  const [year, monthNum] = yearMonth.split("-").map(Number);
  const date = new Date(year, monthNum - 2, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
};

// По умолчанию — прошлый месяц: текущий ещё не закончился
const month = ref(previousMonth(currentMonth()));
const report = ref(null);
const pending = ref(false);
const loadError = ref(false);
const onlyActivated = ref(false);

const summary = computed(() => report.value?.summary || {});

// Месяцы для выбора: от первого месяца с данными до текущего, новые сверху
const monthOptions = computed(() => {
  const first = report.value?.first_month || month.value;
  const options = [];
  let cursor = currentMonth();

  while (cursor >= first && options.length < 120) {
    options.push(cursor);
    cursor = previousMonth(cursor);
  }

  if (!options.includes(month.value)) options.push(month.value);
  return options;
});

/* ---------- Показатели ---------- */

// «из 18 · 22%»
const ofTotal = (value, total) => {
  if (!total) return t("pages.reports.of", { total: 0 });
  return `${t("pages.reports.of", { total })} · ${Math.round((value / total) * 100)}%`;
};

// Незаконченный месяц сравниваем с тем же периодом прошлого, законченный — с целым прошлым
const comparedTo = computed(() =>
  report.value?.in_progress ? summary.value.signed_prev_same_period : summary.value.signed_prev,
);

const signedDelta = computed(() => (report.value ? summary.value.signed - comparedTo.value : 0));

const deltaText = computed(() => {
  const period = report.value?.in_progress ? "same_period" : "prev";

  if (signedDelta.value === 0) return t(`pages.reports.kpi.equal_${period}`);

  const delta = signedDelta.value > 0 ? `+${signedDelta.value}` : String(signedDelta.value);
  return t(`pages.reports.kpi.vs_${period}`, { delta });
});

const trendColumns = computed(() => [
  { key: "signed", label: t("pages.reports.chart.signed") },
  { key: "active", label: t("pages.reports.chart.active") },
]);

/* ---------- Медиаторы: сортировка, выгрузка, переход к соглашениям ---------- */

const fullName = (row) => [row.last_name, row.first_name, row.given_name].filter(Boolean).join(" ");

const mediatorHeads = computed(() => [
  { keyName: "name", title: t("pages.reports.mediators.name"), sortType: "alpha" },
  { keyName: "signed_in_month", title: t("pages.reports.mediators.signed"), sortType: "numeric" },
  { keyName: "created_in_month", title: t("pages.reports.mediators.created"), sortType: "numeric" },
  { keyName: "signed_total", title: t("pages.reports.mediators.total"), sortType: "numeric" },
  { keyName: "balance", title: t("pages.reports.mediators.balance"), sortType: "numeric" },
  { keyName: "last_signed_at", title: t("pages.reports.mediators.last"), sortType: "numeric" },
  { keyName: "since", title: t("pages.reports.mediators.since"), sortType: "numeric" },
]);

// Сортировка на странице: медиаторов немного, весь список уже загружен
const sortKey = ref("signed_in_month");
const sortDirection = ref("desc");
const noop = () => {};

const sortValue = (row, key) => {
  if (key === "name") return fullName(row).toLocaleLowerCase();
  // Без пакета (администратор) — ниже всех при сортировке по остатку
  if (key === "balance") return row.balance ?? -1;
  return row[key] ?? "";
};

// Подписей мало или нет — заметно в таблице
const balanceClass = (row) => {
  if (row.balance === null || row.balance === undefined) return "text-inactive";
  if (row.balance < 1) return "report-balance-empty";
  return row.balance <= 2 ? "report-balance-low" : null;
};

const sortedMediators = computed(() => {
  const rows = (report.value?.mediators || []).filter((row) => !onlyActivated.value || row.signed_total > 0);
  const direction = sortDirection.value === "asc" ? 1 : -1;
  const key = sortKey.value;

  // При равенстве — по ФИО, чтобы порядок не прыгал
  return [...rows].sort((a, b) => {
    const left = sortValue(a, key);
    const right = sortValue(b, key);

    if (left < right) return -1 * direction;
    if (left > right) return 1 * direction;
    return fullName(a).localeCompare(fullName(b));
  });
});

// Соглашения медиатора — в списке соглашений с фильтром (только для администратора)
const agreementsLink = (row) => ({
  path: "/dashboard",
  query: { mediator: String(row.user_id), mname: fullName(row) },
});

// CSV для Excel: «;» и BOM — иначе русские буквы и колонки в Excel не распознаются
const csvCell = (value) => {
  const text = String(value ?? "");
  return /[";\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

const downloadCsv = () => {
  const header = [
    t("pages.reports.mediators.name"),
    t("pages.reports.associations.name"),
    t("pages.reports.mediators.signed"),
    t("pages.reports.mediators.created"),
    t("pages.reports.mediators.total"),
    t("pages.reports.mediators.balance"),
    t("pages.reports.mediators.last"),
    t("pages.reports.mediators.since"),
  ];

  const lines = sortedMediators.value.map((row) => [
    fullName(row),
    row.association_short || "",
    row.signed_in_month,
    row.created_in_month,
    row.signed_total,
    row.balance ?? "",
    formatDay(row.last_signed_at, locale.value),
    formatDay(row.since, locale.value),
  ]);

  const csv = [header, ...lines].map((line) => line.map(csvCell).join(";")).join("\r\n");

  try {
    const url = URL.createObjectURL(new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `mediators-${report.value.month}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (error) {
    toast.error({ title: t("pages.reports.mediators.download_error") });
  }
};

/* ---------- Загрузка ---------- */

// Ответ на устаревший запрос (месяц успели сменить) не показываем
let requestId = 0;

const load = async () => {
  const id = ++requestId;
  pending.value = true;
  loadError.value = false;

  try {
    const res = await $axiosPlugin.get("reports/mediators", { params: { month: month.value } });
    if (id !== requestId) return;
    report.value = res.data;
  } catch (error) {
    if (id !== requestId) return;
    loadError.value = true;
  } finally {
    if (id === requestId) pending.value = false;
  }
};

watch(month, load);
onMounted(load);
</script>
