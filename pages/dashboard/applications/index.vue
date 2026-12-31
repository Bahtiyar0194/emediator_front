<template>
  <div class="col-span-12">
    <div class="custom-grid">
      <div class="col-span-12 flex flex-col gap-3">
        <h1 class="dashboard-title">{{ $t("pages.applications.title") }}</h1>
        <p class="mb-0 text-sm text-inactive">{{ $t("pages.applications.description") }}</p>

        <div class="flex flex-wrap items-center gap-2">
          <div class="orders-filter" role="radiogroup" :aria-label="$t('pages.applications.filter_label')">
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
              {{ $t(`pages.applications.filter.${item}`) }}
            </button>
          </div>

          <div class="form-group-border active flex-1 min-w-[14rem]">
            <i class="ph ph-magnifying-glass" aria-hidden="true"></i>
            <input id="applications-search" v-model.trim="search" type="search" autocomplete="off" placeholder=" " />
            <label for="applications-search">{{ $t("pages.applications.search") }}</label>
          </div>
        </div>
      </div>

      <div v-if="loading && !list" class="col-span-12 py-8">
        <loader :className="'overlay !relative'" :showPendingText="true" :pendingText="$t('loading')" />
      </div>

      <div v-else-if="loadError" class="col-span-12">
        <alert :className="'danger'">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <p class="mb-0" role="alert"><b>{{ $t("pages.applications.load_error") }}</b></p>
            <button type="button" class="btn btn-sm btn-light" @click="load()">
              <i class="ph ph-arrows-clockwise"></i>
              {{ $t("pages.auth.sign.retry") }}
            </button>
          </div>
        </alert>
      </div>

      <div v-else-if="!list?.length" class="col-span-12">
        <alert :className="'light'">
          <p class="mb-0">
            {{
              search
                ? $t("pages.orders.empty_search")
                : $t(status === "pending" ? "pages.applications.empty_pending" : "pages.applications.empty")
            }}
          </p>
        </alert>
      </div>

      <div v-else class="col-span-12">
        <ul class="orders-list">
          <li v-for="item in list" :key="item.id" class="orders-row !flex-wrap">
            <userAvatar :padding="0" :className="'w-12 h-12 text-base'" :user="item.user" />

            <div class="orders-row-main">
              <div class="flex flex-wrap items-center gap-2">
                <b>{{ fullName(item.user) }}</b>
                <span class="orders-status" :class="item.status">{{ $t(`pages.applications.status.${item.status}`) }}</span>
                <span class="report-tag">
                  {{ $t(item.is_mediator ? "pages.applications.kind_change" : "pages.applications.kind_new") }}
                </span>
              </div>
              <p class="mb-0 text-sm text-inactive">
                {{ $t("pages.applications.number", { id: item.id }) }} · {{ $t("form.iin.title") }} {{ item.user.iin }} ·
                {{ formatDateTime(item.submitted_at, locale) }}
              </p>
              <p v-if="item.status !== 'pending'" class="mb-0 text-sm text-inactive">
                {{ $t("pages.applications.processed", { date: formatDateTime(item.processed_at, locale) }) }}
                <template v-if="item.admin"> · {{ item.admin }}</template>
              </p>
              <p v-if="item.comment" class="mb-0 text-sm whitespace-pre-line">{{ item.comment }}</p>

              <p class="orders-contacts">
                <a :href="`tel:+${phoneDigits(item.data.phone)}`">
                  <i class="ph ph-phone" aria-hidden="true"></i>{{ formatPhone(item.data.phone) }}
                </a>
                <a :href="`https://wa.me/${phoneDigits(item.data.phone)}`" target="_blank" rel="noopener">
                  <i class="ph ph-whatsapp-logo" aria-hidden="true"></i>WhatsApp
                </a>
                <a :href="`mailto:${item.data.email}`">
                  <i class="ph ph-envelope-simple" aria-hidden="true"></i>{{ item.data.email }}
                </a>
              </p>
            </div>

            <!-- Ждущая заявка раскрыта сразу: её и пришли проверять -->
            <details class="w-full" :open="item.status === 'pending'">
              <summary class="cabinet-link">{{ $t("pages.applications.details") }}</summary>
              <!-- Сравниваем с действующими данными, только пока решение не принято -->
              <mediatorDetails
                :data="item.data"
                :current="item.status === 'pending' ? item.current : null"
                :locations="locations"
                :newCertificate="item.status === 'pending' && item.new_certificate"
              />
            </details>

            <div class="orders-row-actions !w-full flex-wrap">
              <div class="flex flex-wrap gap-2 mr-auto">
                <button v-if="item.has_certificate" type="button" class="btn btn-sm btn-light" @click="openFile(`/mediator_applications/${item.id}/certificate`)">
                  <i class="ph ph-file-text" aria-hidden="true"></i>
                  {{ $t("pages.profile.form.file_view") }}
                </button>
                <button v-if="item.contract" type="button" class="btn btn-sm btn-light" @click="openFile(`/joining_contract/${item.contract.uuid}/file`)">
                  <i class="ph ph-seal-check" aria-hidden="true"></i>
                  {{ $t("pages.applications.contract", { date: formatDay(item.contract.signed_at, locale) }) }}
                </button>
              </div>
              <button v-if="item.status === 'pending' || item.status === 'signing'" type="button" class="btn btn-sm btn-light" @click="openDecline(item)">
                {{ $t("pages.applications.decline") }}
              </button>
              <button v-if="item.status === 'pending'" type="button" class="btn btn-sm btn-success" @click="approveTarget = item">
                <i class="ph ph-check"></i>
                {{ $t("pages.applications.approve") }}
              </button>
            </div>
          </li>
        </ul>

        <p v-if="total > list.length" class="text-sm text-inactive mt-3 mb-0">
          {{ $t("pages.orders.limited", { shown: list.length, total }) }}
        </p>
      </div>
    </div>
  </div>

  <!-- Одобрить -->
  <modal
    :show="Boolean(approveTarget)"
    :onClose="() => (approveTarget = null)"
    :className="'modal-sm'"
    :showLoader="false"
    :closeOnClickSelf="!busy"
  >
    <template v-slot:header_content>
      <h4>{{ $t("pages.applications.approve_title") }}</h4>
    </template>
    <template v-if="approveTarget" v-slot:body_content>
      <p><b>{{ fullName(approveTarget.user) }}</b></p>
      <p>{{ $t(`pages.applications.${approveTarget.is_mediator ? "approve_change" : contractEnabled ? "approve_contract" : "approve_new"}`) }}</p>
      <p class="text-sm text-inactive">{{ $t("pages.applications.approve_check") }}</p>
      <div class="btn-wrap justify-end">
        <button type="button" class="btn btn-light" :disabled="busy" @click="approveTarget = null">
          {{ $t("pages.applications.back") }}
        </button>
        <button type="button" class="btn btn-success" :disabled="busy" @click="approve">
          <i class="ph" :class="busy ? 'ph-spin ph-spinner-gap' : 'ph-check'"></i>
          {{ $t("pages.applications.approve") }}
        </button>
      </div>
    </template>
  </modal>

  <!-- Вернуть или отклонить -->
  <modal
    :show="Boolean(declineTarget)"
    :onClose="() => (declineTarget = null)"
    :className="'modal-md'"
    :showLoader="false"
    :closeOnClickSelf="false"
  >
    <template v-slot:header_content>
      <h4>{{ $t("pages.applications.decline_title") }}</h4>
    </template>
    <template v-if="declineTarget" v-slot:body_content>
      <form @submit.prevent="decline">
        <div class="flex flex-col gap-3 mb-5" role="radiogroup" :aria-label="$t('pages.applications.decline_title')">
          <label v-for="option in ['returned', 'rejected']" :key="option" class="custom-radio">
            <input v-model="decision" type="radio" name="application-decision" :value="option" />
            <span>{{ $t(`pages.applications.decision.${option}`) }}</span>
          </label>
        </div>
        <div class="form-group-border active mb-4">
          <i class="ph ph-chat-circle-text" aria-hidden="true"></i>
          <textarea id="application-comment" v-model="comment" rows="4" maxlength="1000" placeholder=" "></textarea>
          <label for="application-comment" :class="{ 'label-error': commentError }">
            {{ $t(commentError ? "pages.applications.comment_required" : "pages.applications.comment") }}
          </label>
        </div>
        <div class="btn-wrap justify-end">
          <button type="button" class="btn btn-light" :disabled="busy" @click="declineTarget = null">
            {{ $t("pages.applications.back") }}
          </button>
          <button type="submit" class="btn" :class="decision === 'rejected' ? 'btn-danger' : 'btn-primary'" :disabled="busy">
            <i v-if="busy" class="ph ph-spin ph-spinner-gap"></i>
            {{ $t(`pages.applications.decision_do.${decision}`) }}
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
import userAvatar from "../../../components/ui/userAvatar.vue";
import mediatorDetails from "../../../components/cabinet/mediatorDetails.vue";
import { formatDateTime, formatDay } from "../../../utils/formatDate";
import { openBlob } from "../../../utils/openBlob";
import { formatPhone, phoneDigits } from "../../../utils/phone";

const { $axiosPlugin } = useNuxtApp();
const { t, localeProperties } = useI18n();
const toast = useToast();
const { count: pendingApplications } = usePendingApplications();

definePageMeta({
  layout: "dashboard",
  middleware: ["sanctum:auth"],
});

useHead({
  title: computed(() => t("pages.applications.title")),
  meta: [{ name: "description", content: computed(() => t("site.description")) }],
});

// «Ждут подписи» — только когда включён договор присоединения
const contractEnabled = ref(false);
const FILTERS = computed(() => ["pending", "returned", contractEnabled.value && "signing", "approved", "rejected", "all"].filter(Boolean));

const locale = computed(() => localeProperties.value.code);
const status = ref("pending");
const search = ref("");
const list = ref(null);
const locations = ref({});
const total = ref(0);
// До первого ответа — загрузка: запрос идёт только из браузера (сервер страницу рисует без него)
const loading = ref(true);
const loadError = ref(false);
const busy = ref(false);

const approveTarget = ref(null);
const declineTarget = ref(null);
const decision = ref("returned");
const comment = ref("");
const commentError = ref(false);

const fullName = (user) => [user.last_name, user.first_name, user.given_name].filter(Boolean).join(" ");

// Номер запроса: ответ на устаревший фильтр отбрасываем
let requestId = 0;

const load = async ({ keepList = false } = {}) => {
  const id = ++requestId;
  loading.value = true;
  loadError.value = false;
  if (!keepList) list.value = null;

  try {
    const { data } = await $axiosPlugin.get("/mediator_applications", {
      params: {
        status: status.value === "all" ? null : status.value,
        search: search.value || null,
        lang: locale.value,
      },
    });
    if (id !== requestId) return;
    list.value = data.applications;
    locations.value = data.locations;
    total.value = data.total;
    contractEnabled.value = data.contract_enabled;
    pendingApplications.value = data.pending;
  } catch {
    if (id !== requestId) return;
    list.value = null;
    loadError.value = true;
  } finally {
    if (id === requestId) loading.value = false;
  }
};

onMounted(() => load());
watch(status, () => load());

let searchTimer = null;
watch(search, () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => load(), 350);
});
onBeforeUnmount(() => clearTimeout(searchTimer));

const openFile = async (url) => {
  try {
    await openBlob($axiosPlugin, url);
  } catch {
    toast.error({ title: t("an_error_occurred") });
  }
};

/* ---------- Решение ---------- */

const closeModals = () => {
  approveTarget.value = null;
  declineTarget.value = null;
};

const send = async (url, body, message) => {
  busy.value = true;

  try {
    await $axiosPlugin.post(url, { ...body, lang: locale.value });
    closeModals();
    toast.success({ title: message });
    await load({ keepList: true });
  } catch (err) {
    toast.error({ title: err?.response?.data?.message || t("an_error_occurred") });
    // Заявку уже обработал другой администратор или отозвал медиатор
    if (err?.response?.status === 422) {
      closeModals();
      load({ keepList: true });
    }
  } finally {
    busy.value = false;
  }
};

const approve = () =>
  send(
    `/mediator_applications/${approveTarget.value.id}/approve`,
    {},
    t("pages.applications.approved", { name: fullName(approveTarget.value.user) }),
  );

const openDecline = (item) => {
  decision.value = "returned";
  comment.value = "";
  commentError.value = false;
  declineTarget.value = item;
};

watch(comment, () => (commentError.value = false));

const decline = () => {
  if (!comment.value.trim()) {
    commentError.value = true;
    return;
  }

  return send(
    `/mediator_applications/${declineTarget.value.id}/decline`,
    { status: decision.value, comment: comment.value },
    t(`pages.applications.declined.${decision.value}`),
  );
};
</script>
