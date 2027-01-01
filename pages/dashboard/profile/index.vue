<template>
  <div class="col-span-12">
    <div class="custom-grid">
      <div class="col-span-12">
        <h1 class="dashboard-title">{{ $t("pages.profile.title") }}</h1>
      </div>

      <div v-if="authUser" class="col-span-12">
        <profilePhoto />
      </div>

      <div v-if="loading && !profile" class="col-span-12 py-8">
        <loader :className="'overlay !relative'" :showPendingText="true" :pendingText="$t('loading')" />
      </div>

      <div v-else-if="loadError" class="col-span-12">
        <alert :className="'danger'">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <p class="mb-0" role="alert"><b>{{ $t("pages.profile.load_error") }}</b></p>
            <button type="button" class="btn btn-sm btn-light" @click="load">
              <i class="ph ph-arrows-clockwise"></i>
              {{ $t("pages.auth.sign.retry") }}
            </button>
          </div>
        </alert>
      </div>

      <div v-else-if="profile" class="col-span-12 flex flex-col gap-4 lg:gap-6">
        <joiningContract
          v-if="profile.contract"
          ref="contractRef"
          :contract="profile.contract"
          :isMediator="Boolean(mediator)"
          :notice="profile.contract_notice"
          @signed="afterContract"
          @stale="load"
        />

        <section class="card cabinet-card">
          <h2 class="cabinet-title">
            {{ $t(mediator ? "pages.profile.mediator.title" : "pages.profile.become.title") }}
          </h2>

          <!-- ===== Состояние заявки ===== -->
          <div v-if="status === 'pending'" class="cabinet-status" role="status">
            <p class="mb-1">
              <i class="ph ph-clock mr-1" aria-hidden="true"></i>
              <b>{{ $t(mediator ? "pages.profile.status.pending_change" : "pages.profile.status.pending") }}</b>
            </p>
            <p class="mb-0 text-sm">
              {{ $t("pages.profile.status.sent_at", { date: formatDateTime(application.submitted_at, locale) }) }}
              {{ $t("pages.profile.status.pending_text") }}
            </p>
          </div>
          <div v-else-if="status === 'signing'" class="cabinet-status" role="status">
            <p class="mb-1">
              <i class="ph ph-check mr-1" aria-hidden="true"></i>
              <b>{{ $t("pages.profile.status.signing") }}</b>
            </p>
            <p class="mb-0 text-sm">{{ $t("pages.profile.status.signing_text") }}</p>
          </div>
          <div v-else-if="status === 'returned' || status === 'rejected'" class="cabinet-status" :class="status" role="status">
            <p class="mb-1"><b>{{ $t(`pages.profile.status.${status}`) }}</b></p>
            <p class="mb-0 whitespace-pre-line">{{ application.comment }}</p>
          </div>

          <!-- ===== Анкета ===== -->
          <template v-if="editing">
            <mediatorForm
              :initial="initial"
              :profile="profile"
              :hasCertificate="profile.has_certificate"
              :cancellable="status !== 'returned'"
              @dirty="dirty = $event"
              @saved="afterSubmit"
              @stale="afterSubmit"
              @cancel="stopEditing"
              @viewCertificate="viewCertificate"
            />
            <button v-if="status === 'returned'" type="button" class="cabinet-link mt-3" @click="withdrawVisible = true">
              {{ $t("pages.profile.withdraw.button") }}
            </button>
          </template>

          <template v-else>
            <!-- Действующие данные медиатора -->
            <template v-if="mediator">
              <div v-if="!mediator.is_active" class="cabinet-status rejected">
                <p class="mb-0">{{ $t("pages.profile.mediator.blocked") }}</p>
              </div>
              <div v-else-if="incomplete && status !== 'pending'" class="cabinet-status returned">
                <p class="mb-0">{{ $t("pages.profile.mediator.incomplete") }}</p>
              </div>
              <mediatorDetails :data="mediator" :locations="locationNames" />
            </template>

            <!-- Ещё не медиатор: что будет дальше -->
            <template v-else-if="!status || status === 'approved'">
              <p>{{ $t("pages.profile.become.text") }}</p>
              <ol class="cabinet-steps">
                <li v-for="step in 3" :key="step">{{ $t(`pages.profile.become.step${step}${step === 3 && profile.contract_enabled ? "_contract" : ""}`) }}</li>
              </ol>
            </template>

            <!-- Отправленная анкета -->
            <template v-if="status === 'pending' || status === 'signing'">
              <p v-if="mediator" class="font-semibold mt-4 mb-0">{{ $t("pages.profile.mediator.new_data") }}</p>
              <mediatorDetails
                :data="application.data"
                :current="mediator"
                :locations="locationNames"
                :newCertificate="application.new_certificate"
                :onlyChanged="Boolean(mediator)"
              />
            </template>

            <div class="btn-wrap mt-4">
              <button v-if="status === 'pending' || status === 'signing'" type="button" class="btn btn-light" @click="withdrawVisible = true">
                <i class="ph ph-arrow-counter-clockwise" aria-hidden="true"></i>
                {{ $t("pages.profile.withdraw.button") }}
              </button>
              <button v-else type="button" class="btn btn-primary" @click="editing = true">
                <i class="ph ph-pencil-simple" aria-hidden="true"></i>
                {{ $t(mediator ? "pages.profile.mediator.change" : status === "rejected" ? "pages.profile.become.again" : "pages.profile.become.button") }}
              </button>
              <button v-if="profile.has_certificate" type="button" class="btn btn-light" @click="viewCertificate">
                <i class="ph ph-file-text" aria-hidden="true"></i>
                {{ $t("pages.profile.form.file_view") }}
              </button>
            </div>

            <!-- Отказ от договора присоединения (пункт 10.2) -->
            <button v-if="profile.leave" type="button" class="cabinet-link cabinet-link-danger mt-4" @click="openQuit">
              {{ $t("pages.profile.quit.button") }}
            </button>
          </template>
        </section>

        <nameGenitive v-if="profile.name_genitive" :genitive="profile.name_genitive" @update="profile.name_genitive = $event" />

        <catalogVisibility v-if="profile.catalog" id="catalog-card" :catalog="profile.catalog" @update="profile.catalog = $event" />

        <emailNotifications v-if="profile.email_notifications" :settings="profile.email_notifications" @update="profile.email_notifications = $event" />

        <telegramConnect v-if="profile.telegram" :telegram="profile.telegram" @update="profile.telegram = $event" />
      </div>
    </div>
  </div>

  <!-- Завершить деятельность -->
  <modal
    :show="quitVisible"
    :onClose="() => (quitVisible = false)"
    :className="'modal-lg'"
    :showLoader="false"
    :closeOnClickSelf="!busy"
  >
    <template v-slot:header_content>
      <h4>{{ $t("pages.profile.quit.title") }}</h4>
    </template>
    <template v-slot:body_content>
      <p class="mb-2">{{ $t("pages.profile.quit.text") }}</p>
      <ul class="quit-list">
        <li v-for="n in 3" :key="n">{{ $t(`pages.profile.quit.effect${n}`) }}</li>
      </ul>
      <p>{{ $t("pages.profile.quit.return") }}</p>

      <template v-if="profile?.leave?.unfinished.length">
        <p class="font-semibold mb-2">{{ $t("pages.profile.quit.unfinished", { count: profile.leave.unfinished.length }) }}</p>
        <ul class="quit-list">
          <li v-for="doc in profile.leave.unfinished" :key="doc.uuid">
            <nuxt-link :to="localePath({ path: '/dashboard', query: { open: doc.uuid } })" class="cabinet-link">
              {{ doc.title || $t("pages.profile.quit.untitled") }}
            </nuxt-link>
            <span class="text-sm text-inactive"> — {{ formatDateTime(doc.created_at, locale) }}</span>
          </li>
        </ul>
      </template>

      <label class="custom-checkbox mb-4">
        <input v-model="quitConfirmed" type="checkbox" :disabled="busy" />
        <span>{{ $t("pages.profile.quit.confirm") }}</span>
      </label>

      <div class="btn-wrap justify-end">
        <button type="button" class="btn btn-light" :disabled="busy" @click="quitVisible = false">
          {{ $t("pages.profile.quit.keep") }}
        </button>
        <button type="button" class="btn btn-danger" :disabled="busy || !quitConfirmed" @click="quit">
          <i class="ph" :class="busy ? 'ph-spin ph-spinner-gap' : 'ph-sign-out'"></i>
          {{ $t("pages.profile.quit.submit") }}
        </button>
      </div>
    </template>
  </modal>

  <!-- Отозвать заявку -->
  <modal
    :show="withdrawVisible"
    :onClose="() => (withdrawVisible = false)"
    :className="'modal-sm'"
    :showLoader="false"
    :closeOnClickSelf="!busy"
  >
    <template v-slot:header_content>
      <h4>{{ $t("pages.profile.withdraw.title") }}</h4>
    </template>
    <template v-slot:body_content>
      <p>{{ $t("pages.profile.withdraw.text") }}</p>
      <div class="btn-wrap justify-end">
        <button type="button" class="btn btn-light" :disabled="busy" @click="withdrawVisible = false">
          {{ $t("pages.profile.withdraw.keep") }}
        </button>
        <button type="button" class="btn btn-danger" :disabled="busy" @click="withdraw">
          <i class="ph" :class="busy ? 'ph-spin ph-spinner-gap' : 'ph-arrow-counter-clockwise'"></i>
          {{ $t("pages.profile.withdraw.button") }}
        </button>
      </div>
    </template>
  </modal>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import alert from "../../../components/ui/alert.vue";
import catalogVisibility from "../../../components/cabinet/catalogVisibility.vue";
import loader from "../../../components/ui/loader.vue";
import modal from "../../../components/ui/modal.vue";
import joiningContract from "../../../components/cabinet/joiningContract.vue";
import mediatorDetails from "../../../components/cabinet/mediatorDetails.vue";
import mediatorForm from "../../../components/cabinet/mediatorForm.vue";
import nameGenitive from "../../../components/cabinet/nameGenitive.vue";
import profilePhoto from "../../../components/cabinet/profilePhoto.vue";
import telegramConnect from "../../../components/cabinet/telegramConnect.vue";
import emailNotifications from "../../../components/cabinet/emailNotifications.vue";
import { formatDateTime } from "../../../utils/formatDate";
import { openBlob } from "../../../utils/openBlob";

const { $axiosPlugin } = useNuxtApp();
const { t, localeProperties } = useI18n();
const authUser = useSanctumUser();
const { refreshIdentity } = useSanctumAuth();
const { refresh: refreshNotifications } = useNotifications();
const toast = useToast();
const route = useRoute();
const router = useRouter();

definePageMeta({
  layout: "dashboard",
  middleware: ["sanctum:auth"],
});

useHead({
  title: computed(() => t("pages.profile.title")),
  meta: [{ name: "description", content: computed(() => t("site.description")) }],
});

const locale = computed(() => localeProperties.value.code);

const profile = ref(null);
const loading = ref(true); // до первого ответа: запрос идёт только из браузера
const loadError = ref(false);
const editing = ref(false);
const dirty = ref(false);
const withdrawVisible = ref(false);
const quitVisible = ref(false);
const quitConfirmed = ref(false);
const localePath = useLocalePath();
const busy = ref(false);

const mediator = computed(() => profile.value?.mediator || null);
const application = computed(() => profile.value?.application || null);
const status = computed(() => application.value?.status || null);

// Медиаторы, заведённые администратором раньше: в их данных нет сведений для каталога
const incomplete = computed(
  () => !mediator.value?.languages.length || !mediator.value?.specializations.length || !mediator.value?.has_certificate,
);

// Форма: исправление своей заявки — из неё; иначе действующие данные и контакты профиля
const initial = computed(() => {
  if (status.value === "returned" || status.value === "rejected") return application.value.data;

  const contacts = profile.value.contacts;
  const base = mediator.value || application.value?.data || {};

  return {
    ...base,
    phone: contacts.phone || base.phone,
    email: contacts.email || base.email,
    location_id: base.location_id || contacts.location_id,
  };
});

const locationNames = computed(() => {
  const names = {};
  const collect = (nodes) =>
    nodes?.forEach((node) => {
      names[node.location_id] = node.location_name;
      collect(node.childs);
    });
  collect(profile.value?.locations);
  return names;
});

const load = async () => {
  loading.value = true;
  loadError.value = false;

  try {
    profile.value = (await $axiosPlugin.get("/cabinet/profile", { params: { lang: locale.value } })).data;
    dirty.value = false;
    editing.value = status.value === "returned";

    // Заявку одобрили, пока страница была открыта: обновляем роль в шапке и меню
    const knownMediator = authUser.value?.roles?.some((role) => role.role_type_id === 3);
    if (mediator.value && !knownMediator) refreshIdentity();
  } catch {
    loadError.value = !profile.value;
    if (profile.value) toast.error({ title: t("an_error_occurred") });
  } finally {
    loading.value = false;
  }
};

onMounted(() => {
  const loaded = load();
  if (typeof route.query.d === "string") handleSignReturn(route.query.d);
  else loaded.then(openRequestedContract).then(showRequestedCatalog);
});

// Пришли из плашки или уведомления (?contract=open): сразу открываем договор
const contractRef = ref(null);

const openRequestedContract = async () => {
  if (route.query.contract !== "open") return;

  router.replace({ query: {} });
  await nextTick();
  if (profile.value?.contract?.required) contractRef.value?.open();
};

// Уже на странице профиля, а нажали ссылку в колокольчике
watch(() => route.query.contract, (value) => value === "open" && profile.value && openRequestedContract());

// Приглашение в каталог из колокольчика (?catalog=open): прокручиваем к переключателю согласия
const showRequestedCatalog = async () => {
  if (route.query.catalog !== "open") return;

  router.replace({ query: {} });
  await nextTick();
  document.getElementById("catalog-card")?.scrollIntoView({ behavior: "smooth", block: "center" });
};

watch(() => route.query.catalog, (value) => value === "open" && profile.value && showRequestedCatalog());

/* ---------- Возврат из приложения eGov после подписи договора (?d=ключ) ---------- */

const handleSignReturn = async (key) => {
  router.replace({ query: {} });

  let result = null;

  // Подпись могла ещё сохраняться: ждём до 20 секунд
  for (let i = 0; i < 14; i++) {
    try {
      result = (await $axiosPlugin.post("/auth/sign_return", { key })).data;
    } catch {
      toast.error({ title: t("pages.profile.contract.return_expired") });
      return;
    }

    if (result.status !== "pending") break;
    await new Promise((resolve) => setTimeout(resolve, 1500));
  }

  if (result.status === "signed") {
    toast.success({ title: t("pages.profile.contract.done") });
    refreshIdentity();
    refreshNotifications();
  }
  else if (result.status === "error") toast.error({ title: t("pages.documents.sign_return.failed"), message: result.message || "" });
  else toast.info({ title: t("pages.documents.sign_return.pending") });

  load();
};

const afterSubmit = async () => {
  await load();
  window.scrollTo({ top: 0, behavior: "smooth" });
};

// Договор подписан: плашка в кабинете и уведомления о нём больше не нужны
const afterContract = async () => {
  await afterSubmit();
  refreshIdentity();
  refreshNotifications();
};

const stopEditing = () => {
  if (dirty.value && !window.confirm(t("pages.profile.leave_confirm"))) return;
  dirty.value = false;
  editing.value = false;
};

const withdraw = async () => {
  busy.value = true;

  try {
    await $axiosPlugin.post("/cabinet/application/withdraw", { lang: locale.value });
    toast.success({ title: t("pages.profile.withdraw.done") });
  } catch (err) {
    // Администратор уже принял решение — ниже покажем его
    toast.error({ title: err?.response?.data?.message || t("an_error_occurred") });
  } finally {
    busy.value = false;
    withdrawVisible.value = false;
    await load();
  }
};

const openQuit = () => {
  quitConfirmed.value = false;
  quitVisible.value = true;
};

// Отказ от договора присоединения: роль снята — обновляем меню и профиль
const quit = async () => {
  busy.value = true;

  try {
    await $axiosPlugin.post("/cabinet/leave", { lang: locale.value, confirm: true });
    quitVisible.value = false;
    toast.success({ title: t("pages.profile.quit.done") });
    refreshIdentity();
    refreshNotifications();
    await afterSubmit();
  } catch (err) {
    toast.error({ title: err?.response?.data?.message || t("an_error_occurred") });
  } finally {
    busy.value = false;
  }
};

const viewCertificate = async () => {
  try {
    await openBlob($axiosPlugin, "/cabinet/certificate");
  } catch {
    toast.error({ title: t("an_error_occurred") });
  }
};

/* ---------- Несохранённая анкета ---------- */

const warnBeforeUnload = (event) => event.preventDefault();

watch(dirty, (value) => {
  if (value) window.addEventListener("beforeunload", warnBeforeUnload);
  else window.removeEventListener("beforeunload", warnBeforeUnload);
});

onBeforeUnmount(() => window.removeEventListener("beforeunload", warnBeforeUnload));

onBeforeRouteLeave(() => {
  if (dirty.value) return window.confirm(t("pages.profile.leave_confirm"));
});
</script>
