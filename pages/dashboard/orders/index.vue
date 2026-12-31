<template>
  <div class="col-span-12">
    <div class="custom-grid">
      <div class="col-span-12">
        <h1 class="dashboard-title">{{ $t("pages.orders.title") }}</h1>
      </div>

      <!-- Разделы: заказы и настройка пакетов — разные вещи, не смешиваем их с фильтром статуса -->
      <div class="col-span-12">
        <div class="orders-sections" role="tablist">
          <button
            v-for="item in SECTIONS"
            :id="`orders-tab-${item}`"
            :key="item"
            type="button"
            role="tab"
            class="orders-section"
            :class="{ active: section === item }"
            :aria-selected="section === item"
            :aria-controls="`orders-panel-${item}`"
            @click="switchSection(item)"
          >
            <i class="ph" :class="item === 'orders' ? 'ph-receipt' : 'ph-package'" aria-hidden="true"></i>
            {{ $t(`pages.orders.sections.${item}`) }}
            <span v-if="item === 'orders' && pendingOrders > 0" class="badge badge-sm badge-primary">{{ pendingOrders }}</span>
          </button>
        </div>
      </div>

      <!-- ===== Пакеты ===== -->
      <div
        v-if="section === 'packages'"
        id="orders-panel-packages"
        role="tabpanel"
        aria-labelledby="orders-tab-packages"
        class="col-span-12"
      >
        <packagesEditor @dirty="packagesDirty = $event" />
      </div>

      <!-- ===== Заказы ===== -->
      <template v-else>
        <div id="orders-panel-orders" role="tabpanel" aria-labelledby="orders-tab-orders" class="col-span-12 flex flex-col gap-3">
          <p class="mb-0 text-sm text-inactive">{{ $t("pages.orders.description") }}</p>

          <div class="flex flex-wrap items-center gap-2">
            <!-- Фильтр по статусу -->
            <div class="orders-filter" role="radiogroup" :aria-label="$t('pages.orders.filter_label')">
              <button
                v-for="item in FILTERS"
                :key="item"
                type="button"
                role="radio"
                class="orders-filter-item"
                :class="{ active: status === item }"
                :aria-checked="status === item"
                @click="status = item"
              >
                {{ $t(`pages.orders.filter.${item}`) }}
              </button>
            </div>

            <!-- Поиск: ФИО медиатора или номер заказа -->
            <div class="form-group-border active flex-1 min-w-[14rem]">
              <i class="ph ph-magnifying-glass" aria-hidden="true"></i>
              <input id="orders-search" v-model.trim="search" type="search" autocomplete="off" placeholder=" " />
              <label for="orders-search">{{ $t("pages.orders.search") }}</label>
            </div>

            <span v-if="loading && orders" class="report-updating" role="status">
              <i class="ph ph-spin ph-spinner-gap" aria-hidden="true"></i>
              {{ $t("pages.reports.updating") }}
            </span>
          </div>
        </div>

        <!-- Первая загрузка или смена фильтра: прежний список не показываем -->
        <div v-if="loading && !orders" class="col-span-12 py-8">
          <loader :className="'overlay !relative'" :showPendingText="true" :pendingText="$t('loading')" />
        </div>

        <!-- Сбой загрузки — не путать с «заказов нет» -->
        <div v-else-if="loadError" class="col-span-12">
          <alert :className="'danger'">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <p class="mb-0" role="alert"><b>{{ $t("pages.orders.load_error") }}</b></p>
              <button type="button" class="btn btn-sm btn-light" @click="load">
                <i class="ph ph-arrows-clockwise"></i>
                {{ $t("pages.auth.sign.retry") }}
              </button>
            </div>
          </alert>
        </div>

        <div v-else-if="!orders?.length" class="col-span-12">
          <alert :className="'light'">
            <p class="mb-0">
              {{
                search
                  ? $t("pages.orders.empty_search")
                  : $t(status === "pending" ? "pages.orders.empty_pending" : "pages.orders.empty")
              }}
            </p>
          </alert>
        </div>

        <div v-else class="col-span-12">
          <ul class="orders-list">
            <li v-for="order in orders" :key="order.id" class="orders-row">
              <div class="orders-row-main">
                <div class="flex flex-wrap items-center gap-2">
                  <b>{{ $t("billing.order.number", { number: order.number }) }}</b>
                  <span class="orders-status" :class="order.status">{{ $t(`pages.orders.status.${order.status}`) }}</span>
                  <!-- Сколько заказ ждёт: старые не теряются среди новых -->
                  <span v-if="order.status === 'pending'" class="orders-age" :class="{ stale: ageHours(order) >= 24 }">
                    <i class="ph ph-clock" aria-hidden="true"></i>
                    {{ ageText(order) }}
                  </span>
                </div>

                <p class="mb-0">
                  {{ order.user_name }} ·
                  {{ $t("billing.order.package", { count: order.signatures }) }} ·
                  <b>{{ money(order.price) }}</b>
                </p>

                <p class="mb-0 text-sm text-inactive">
                  {{ $t("pages.orders.created_at", { date: formatDateTime(order.created_at, localeProperties.code) }) }}
                </p>
                <p v-if="order.status !== 'pending'" class="mb-0 text-sm text-inactive">
                  {{
                    $t(`pages.orders.processed_at.${order.status}`, {
                      date: formatDateTime(order.processed_at, localeProperties.code),
                    })
                  }}
                  <template v-if="order.admin"> · {{ order.admin }}</template>
                  <template v-if="order.comment"> · {{ order.comment }}</template>
                </p>

                <!-- Связаться с медиатором -->
                <p v-if="order.phone || order.email" class="orders-contacts">
                  <a v-if="order.phone" :href="`tel:+${phoneDigits(order.phone)}`">
                    <i class="ph ph-phone" aria-hidden="true"></i>{{ formatPhone(order.phone) }}
                  </a>
                  <a v-if="order.phone" :href="`https://wa.me/${phoneDigits(order.phone)}`" target="_blank" rel="noopener">
                    <i class="ph ph-whatsapp-logo" aria-hidden="true"></i>WhatsApp
                  </a>
                  <a v-if="order.email" :href="`mailto:${order.email}`">
                    <i class="ph ph-envelope-simple" aria-hidden="true"></i>{{ order.email }}
                  </a>
                </p>
              </div>

              <div v-if="order.status === 'pending'" class="orders-row-actions">
                <button type="button" class="btn btn-sm btn-light" @click="openCancel(order)">
                  {{ $t("pages.orders.cancel") }}
                </button>
                <button type="button" class="btn btn-sm btn-success" @click="approveTarget = order">
                  <i class="ph ph-check"></i>
                  {{ $t("pages.orders.approve") }}
                </button>
              </div>
            </li>
          </ul>

          <p v-if="total > orders.length" class="text-sm text-inactive mt-3 mb-0">
            {{ $t("pages.orders.limited", { shown: orders.length, total }) }}
          </p>
        </div>
      </template>
    </div>
  </div>

  <!-- Одобрение: деньги поступили -->
  <modal
    :show="Boolean(approveTarget)"
    :onClose="() => (approveTarget = null)"
    :className="'modal-sm'"
    :showLoader="false"
    :closeOnClickSelf="!busy"
  >
    <template v-slot:header_content>
      <h4>{{ $t("pages.orders.approve_title", { number: approveTarget?.number }) }}</h4>
    </template>
    <template v-if="approveTarget" v-slot:body_content>
      <p>
        {{
          $t("pages.orders.approve_text", {
            price: money(approveTarget.price),
            name: approveTarget.user_name,
            count: approveTarget.signatures,
          })
        }}
      </p>
      <div class="btn-wrap justify-end">
        <button type="button" class="btn btn-light" :disabled="busy" @click="approveTarget = null">
          {{ $t("pages.orders.not_yet") }}
        </button>
        <button type="button" class="btn btn-success" :disabled="busy" @click="approve">
          <i class="ph" :class="busy ? 'ph-spin ph-spinner-gap' : 'ph-check'"></i>
          {{ $t("pages.orders.approve_do", { count: approveTarget.signatures }) }}
        </button>
      </div>
    </template>
  </modal>

  <!-- Отмена: оплата не поступила -->
  <modal
    :show="Boolean(cancelTarget)"
    :onClose="() => (cancelTarget = null)"
    :className="'modal-sm'"
    :showLoader="false"
    :closeOnClickSelf="!busy"
  >
    <template v-slot:header_content>
      <h4>{{ $t("pages.orders.cancel_title", { number: cancelTarget?.number }) }}</h4>
    </template>
    <template v-if="cancelTarget" v-slot:body_content>
      <form @submit.prevent="cancel">
        <p class="text-sm text-inactive">{{ $t("pages.orders.cancel_text") }}</p>
        <div class="form-group-border active mb-4">
          <i class="ph ph-chat-circle-text" aria-hidden="true"></i>
          <input id="orders-cancel-reason" v-model.trim="cancelReason" type="text" maxlength="255" placeholder=" " />
          <label for="orders-cancel-reason">{{ $t("pages.orders.cancel_reason") }}</label>
        </div>
        <div class="btn-wrap justify-end">
          <button type="button" class="btn btn-light" :disabled="busy" @click="cancelTarget = null">
            {{ $t("pages.orders.keep") }}
          </button>
          <button type="submit" class="btn btn-danger" :disabled="busy">
            <i class="ph" :class="busy ? 'ph-spin ph-spinner-gap' : 'ph-x'"></i>
            {{ $t("pages.orders.cancel_do") }}
          </button>
        </div>
      </form>
    </template>
  </modal>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import alert from "../../../components/ui/alert.vue";
import loader from "../../../components/ui/loader.vue";
import modal from "../../../components/ui/modal.vue";
import packagesEditor from "../../../components/billing/packagesEditor.vue";
import { formatDateTime } from "../../../utils/formatDate";
import { formatPhone, phoneDigits } from "../../../utils/phone";

const { $axiosPlugin } = useNuxtApp();
const { t, localeProperties } = useI18n();
const toast = useToast();
const { count: pendingOrders, refresh: refreshPendingOrders } = usePendingOrders();

definePageMeta({
  layout: "dashboard",
  middleware: ["sanctum:auth"],
});

useHead({
  title: computed(() => t("pages.orders.title")),
  meta: [{ name: "description", content: computed(() => t("site.description")) }],
});

const SECTIONS = ["orders", "packages"];
const FILTERS = ["pending", "approved", "cancelled", "all"];

const section = ref("orders");
const status = ref("pending");
const search = ref("");
const orders = ref(null);
const total = ref(0);
const loading = ref(false);
const loadError = ref(false);
const busy = ref(false);
const approveTarget = ref(null);
const cancelTarget = ref(null);
const cancelReason = ref("");

// Несохранённые правки пакетов — спрашиваем перед уходом из раздела
const packagesDirty = ref(false);

const money = (value) => `${new Intl.NumberFormat("ru-RU").format(value)} ₸`;

/* ---------- Загрузка ---------- */

// Номер запроса: ответ на устаревший фильтр (переключили быстро) отбрасываем
let requestId = 0;

const load = async ({ keepList = false } = {}) => {
  const id = ++requestId;
  loading.value = true;
  loadError.value = false;

  // Новый фильтр — прежний список скрываем, чтобы не нажать «Деньги поступили» не там
  if (!keepList) orders.value = null;

  try {
    const res = await $axiosPlugin.get("/billing/orders", {
      params: {
        status: status.value === "all" ? null : status.value,
        search: search.value || null,
      },
    });
    if (id !== requestId) return;
    orders.value = res.data.orders;
    total.value = res.data.total;
    pendingOrders.value = res.data.pending;
  } catch {
    if (id !== requestId) return;
    orders.value = null;
    loadError.value = true;
  } finally {
    if (id === requestId) loading.value = false;
  }
};

// Запросы — только в браузере: на сервере сайта $axiosPlugin нет, и страница открывалась бы с «Не удалось загрузить»
onMounted(() => load());
watch(status, () => load());

// Поиск — с задержкой, чтобы не слать запрос на каждую букву
let searchTimer = null;
watch(search, () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => load(), 350);
});
onBeforeUnmount(() => clearTimeout(searchTimer));

const switchSection = (next) => {
  if (next === section.value) return;
  if (section.value === "packages" && packagesDirty.value && !window.confirm(t("pages.orders.packages.leave_confirm"))) {
    return;
  }

  packagesDirty.value = false;
  section.value = next;
  if (next === "orders") load();
};

onBeforeRouteLeave(() => {
  if (section.value === "packages" && packagesDirty.value) {
    return window.confirm(t("pages.orders.packages.leave_confirm"));
  }
});

/* ---------- Давность заказа ---------- */

const now = ref(Date.now());
let clock = null;
onMounted(() => (clock = setInterval(() => (now.value = Date.now()), 60000)));
onBeforeUnmount(() => clearInterval(clock));

const ageHours = (order) => {
  const created = new Date(String(order.created_at).replace(" ", "T")).getTime();
  return Number.isNaN(created) ? 0 : Math.max(0, (now.value - created) / 3600000);
};

const ageText = (order) => {
  const hours = ageHours(order);
  if (hours < 1) return t("pages.orders.age.now");
  if (hours < 24) return t("pages.orders.age.hours", { count: Math.floor(hours) });
  return t("pages.orders.age.days", { count: Math.floor(hours / 24) });
};

/* ---------- Одобрение и отмена ---------- */

const approve = async () => {
  const order = approveTarget.value;
  busy.value = true;

  try {
    await $axiosPlugin.post(`/billing/orders/${order.id}/approve`, { lang: localeProperties.value.code });
    approveTarget.value = null;
    toast.success({ title: t("pages.orders.approved", { count: order.signatures, name: order.user_name }) });
    await load({ keepList: true });
  } catch (err) {
    toast.error({ title: err?.response?.data?.message || t("an_error_occurred") });
    // Заказ мог обработать другой администратор — показываем актуальный список
    if (err?.response?.status === 422) {
      approveTarget.value = null;
      load({ keepList: true });
    }
  } finally {
    busy.value = false;
    refreshPendingOrders();
  }
};

const openCancel = (order) => {
  cancelReason.value = "";
  cancelTarget.value = order;
};

const cancel = async () => {
  const order = cancelTarget.value;
  busy.value = true;

  try {
    await $axiosPlugin.post(`/billing/orders/${order.id}/cancel`, {
      comment: cancelReason.value,
      lang: localeProperties.value.code,
    });
    cancelTarget.value = null;
    toast.success({ title: t("pages.orders.cancelled") });
    await load({ keepList: true });
  } catch (err) {
    toast.error({ title: err?.response?.data?.message || t("an_error_occurred") });
    if (err?.response?.status === 422) {
      cancelTarget.value = null;
      load({ keepList: true });
    }
  } finally {
    busy.value = false;
    refreshPendingOrders();
  }
};
</script>
