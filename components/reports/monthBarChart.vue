<template>
  <!-- Медиации по месяцам: один ряд, столбцы. Выбранный месяц — насыщенный, с подписью
       значения; остальные — светлее. Подробности — подсказкой при наведении и фокусе,
       все значения — таблицей под графиком -->
  <div class="month-chart">
    <div class="month-chart-plot" :style="{ '--chart-h': `${height}px` }">
      <!-- Верхняя граница шкалы — одна приглушённая линия с числом -->
      <div class="month-chart-grid" aria-hidden="true">
        <span class="month-chart-grid-label">{{ scaleMax }}</span>
      </div>

      <div class="month-chart-bars" role="group" :aria-label="title">
        <button
          v-for="item in items"
          :key="item.month"
          type="button"
          class="month-chart-col"
          :class="{ selected: item.month === selected, partial: item.partial }"
          :aria-pressed="item.month === selected ? 'true' : 'false'"
          :aria-label="describe(item)"
          @click="emit('select', item.month)"
        >
          <span
            v-if="item.month === selected"
            class="month-chart-value"
            :style="{ bottom: `calc(${barHeight(item)}% + 4px)` }"
            aria-hidden="true"
          >
            {{ item[valueKey] }}
          </span>
          <span class="month-chart-bar" :style="{ height: `${barHeight(item)}%` }" aria-hidden="true"></span>
          <span class="month-chart-tip" role="tooltip">{{ describe(item) }}</span>
        </button>
      </div>
    </div>

    <!-- Подписи месяцев -->
    <div class="month-chart-axis" aria-hidden="true">
      <span v-for="item in items" :key="item.month" :class="{ selected: item.month === selected }">
        {{ formatMonth(item.month, locale, "short") }}
      </span>
    </div>

    <!-- Те же данные таблицей: точные значения без наведения и для экранного диктора -->
    <details class="month-chart-table">
      <summary>{{ $t("pages.reports.chart.as_table") }}</summary>
      <div class="table table-sm mt-3">
        <table>
          <thead>
            <tr>
              <th>{{ $t("pages.reports.chart.month") }}</th>
              <th v-for="column in columns" :key="column.key">{{ column.label }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in [...items].reverse()" :key="item.month">
              <td>
                {{ formatMonth(item.month, locale) }}
                <span v-if="item.partial && partialLabel" class="text-xs text-inactive">({{ partialLabel }})</span>
              </td>
              <td v-for="column in columns" :key="column.key" class="tabular-nums">{{ item[column.key] }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </details>
  </div>
</template>

<script setup>
import { computed } from "vue";
import { formatMonth } from "../../utils/formatDate";

const props = defineProps({
  // [{ month: "2026-11", signed: 9, active: 4 }, …] — по возрастанию месяца
  items: {
    type: Array,
    required: true,
  },
  // Какое значение откладывать по высоте
  valueKey: {
    type: String,
    default: "signed",
  },
  // Колонки таблицы и строки подсказки: [{ key, label }]
  columns: {
    type: Array,
    required: true,
  },
  selected: {
    type: String,
    default: null,
  },
  title: {
    type: String,
    default: "",
  },
  locale: {
    type: String,
    default: "ru",
  },
  // Подпись неполного месяца (месяц ещё идёт): столбец со штриховкой
  partialLabel: {
    type: String,
    default: "",
  },
  height: {
    type: Number,
    default: 180,
  },
});

const emit = defineEmits(["select"]);

// Верх шкалы — максимум, округлённый вверх до «круглого» числа (минимум 1)
const scaleMax = computed(() => {
  const max = Math.max(1, ...props.items.map((item) => Number(item[props.valueKey]) || 0));
  if (max <= 5) return max;
  const step = max <= 20 ? 5 : max <= 100 ? 10 : 50;
  return Math.ceil(max / step) * step;
});

// Ненулевое значение — не ниже 2%, чтобы столбец был виден
const barHeight = (item) => {
  const value = Number(item[props.valueKey]) || 0;
  if (!value) return 0;
  return Math.max(2, (value / scaleMax.value) * 100);
};

// «Ноябрь 2026: медиаций — 9, активных медиаторов — 4» (+ «месяц ещё идёт»)
const describe = (item) => {
  const partial = item.partial && props.partialLabel ? ` (${props.partialLabel})` : "";

  return `${formatMonth(item.month, props.locale)}${partial}: ${props.columns
    .map((column) => `${column.label.toLowerCase()} — ${item[column.key]}`)
    .join(", ")}`;
};
</script>
