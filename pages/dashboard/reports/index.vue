<template>
  <div class="col-span-12">
    <div class="custom-grid">
      <!-- Заголовок и месяц отчёта -->
      <div class="col-span-12 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 class="dashboard-title">{{ $t("pages.reports.mediators.title") }}</h1>
          <p class="mb-0 mt-1 text-sm text-inactive">{{ $t("pages.reports.mediators.description") }}</p>
        </div>

        <div class="form-group-border select active label-active report-month">
          <i class="pi pi-calendar" aria-hidden="true"></i>
          <select :id="`${uid}-month`" v-model="month" :disabled="pending && !report">
            <option v-for="option in monthOptions" :key="option" :value="option">
              {{ formatMonth(option, locale) }}
            </option>
          </select>
          <label :for="`${uid}-month`">{{ $t("pages.reports.month") }}</label>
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
              <i class="pi pi-refresh"></i>
              {{ $t("pages.auth.sign.retry") }}
            </button>
          </div>
        </alert>
      </div>

      <template v-else-if="report">
        <!-- Показатели месяца -->
        <div class="col-span-12 report-kpis" :aria-busy="pending ? 'true' : null">
          <div class="report-kpi">
            <p class="report-kpi-label">{{ $t("pages.reports.kpi.signed") }}</p>
            <p class="report-kpi-value">{{ summary.signed }}</p>
            <p class="report-kpi-sub">
              <span v-if="signedDelta !== null" class="report-kpi-delta">
                <i class="pi" :class="signedDelta > 0 ? 'pi-arrow-up' : signedDelta < 0 ? 'pi-arrow-down' : 'pi-minus'" aria-hidden="true"></i>
                {{ $t("pages.reports.kpi.vs_prev", { delta: formatDelta(signedDelta) }) }}
              </span>
              <span>{{ $t("pages.reports.kpi.created", { count: summary.created }) }}</span>
            </p>
          </div>

          <div class="report-kpi">
            <p class="report-kpi-label">{{ $t("pages.reports.kpi.active") }}</p>
            <p class="report-kpi-value">
              {{ summary.active }} <span class="report-kpi-of">{{ $t("pages.reports.of", { total: summary.mediators }) }}</span>
            </p>
            <p class="report-kpi-sub">{{ $t("pages.reports.kpi.active_hint") }}</p>
          </div>

          <div class="report-kpi">
            <p class="report-kpi-label">{{ $t("pages.reports.kpi.retention") }}</p>
            <p class="report-kpi-value">
              <template v-if="summary.active_prev">
                {{ summary.retained }} <span class="report-kpi-of">{{ $t("pages.reports.of", { total: summary.active_prev }) }}</span>
              </template>
              <template v-else>—</template>
            </p>
            <p class="report-kpi-sub">{{ $t("pages.reports.kpi.retention_hint") }}</p>
          </div>

          <div class="report-kpi">
            <p class="report-kpi-label">{{ $t("pages.reports.kpi.activation") }}</p>
            <p class="report-kpi-value">
              {{ summary.activated }} <span class="report-kpi-of">{{ $t("pages.reports.of", { total: summary.mediators }) }}</span>
            </p>
            <p class="report-kpi-sub">
              <span>{{ $t("pages.reports.kpi.activation_hint") }}</span>
              <span v-if="summary.new">{{ $t("pages.reports.kpi.new", { count: summary.new }) }}</span>
            </p>
          </div>
        </div>

        <!-- Динамика за 12 месяцев -->
        <div class="col-span-12">
          <div class="card p-4 sm:p-5">
            <h2 class="report-section-title">{{ $t("pages.reports.chart.title") }}</h2>
            <monthBarChart
              :items="report.trend"
              :columns="trendColumns"
              :selected="report.month"
              :title="$t('pages.reports.chart.title')"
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
                  <td :title="row.full_name || null">{{ row.name }}</td>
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
            <label class="custom-checkbox">
              <input v-model="onlyActivated" type="checkbox" />
              <span>{{ $t("pages.reports.mediators.only_activated") }}</span>
            </label>
          </div>

          <div v-if="visibleMediators.length" class="table table-striped table-sm">
            <table>
              <thead>
                <tr>
                  <th>{{ $t("pages.reports.mediators.name") }}</th>
                  <th class="text-right">{{ $t("pages.reports.mediators.signed") }}</th>
                  <th class="text-right">{{ $t("pages.reports.mediators.created") }}</th>
                  <th class="text-right">{{ $t("pages.reports.mediators.total") }}</th>
                  <th>{{ $t("pages.reports.mediators.last") }}</th>
                  <th>{{ $t("pages.reports.mediators.since") }}</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="row in visibleMediators"
                  :key="row.user_id"
                  :class="{ 'report-row-idle': !row.signed_total }"
                >
                  <td>
                    <span class="font-medium">{{ shortFullName(row) }}</span>
                    <span v-if="!row.in_registry" class="report-tag">{{ $t("pages.reports.mediators.not_in_registry") }}</span>
                    <span class="block text-xs text-inactive">{{ row.association_short || "—" }}</span>
                  </td>
                  <td class="text-right tabular-nums font-semibold">{{ row.signed_in_month }}</td>
                  <td class="text-right tabular-nums">{{ row.created_in_month }}</td>
                  <td class="text-right tabular-nums">{{ row.signed_total }}</td>
                  <td class="whitespace-nowrap">{{ formatDay(row.last_signed_at, locale) || "—" }}</td>
                  <td class="whitespace-nowrap">{{ formatDay(row.since, locale) || "—" }}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <alert v-else :className="'light'">
            <p class="mb-0">{{ $t("pages.reports.mediators.empty") }}</p>
          </alert>
        </div>
      </template>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from "vue";
import loader from "../../../components/ui/loader.vue";
import alert from "../../../components/ui/alert.vue";
import monthBarChart from "../../../components/reports/monthBarChart.vue";
import { formatDay, formatMonth } from "../../../utils/formatDate";
import { uniqueId } from "../../../utils/uniqueId";

const { $axiosPlugin } = useNuxtApp();
const { t, localeProperties } = useI18n();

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

// По умолчанию — прошлый месяц: текущий ещё не закончился
const previousMonth = (yearMonth) => {
  const [year, monthNum] = yearMonth.split("-").map(Number);
  const date = new Date(year, monthNum - 2, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
};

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

const signedDelta = computed(() =>
  report.value ? summary.value.signed - summary.value.signed_prev : null,
);

const formatDelta = (value) => (value > 0 ? `+${value}` : String(value));

const trendColumns = computed(() => [
  { key: "signed", label: t("pages.reports.chart.signed") },
  { key: "active", label: t("pages.reports.chart.active") },
]);

const shortFullName = (row) => [row.last_name, row.first_name, row.given_name].filter(Boolean).join(" ");

// «Только активированные» — скрыть тех, кто не провёл ни одной медиации
const visibleMediators = computed(() =>
  (report.value?.mediators || []).filter((row) => !onlyActivated.value || row.signed_total > 0),
);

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
