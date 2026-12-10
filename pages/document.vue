<template>
  <loader
    v-if="state === 'loading'"
    :className="'full-overlay'"
    :showPendingText="true"
    :pendingText="$t('pages.documents.view.loading')"
  />

  <!-- Доступ: вход по ЭЦП или 4 цифры телефона; вошедший не участник — объяснение и выход -->
  <main v-else-if="state !== 'view'" class="auth-page relative">
    <div class="auth-brand">
      <span class="auth-brand-name">
        <span class="db__brand-mark" aria-hidden="true">E</span>
        E-Mediator
      </span>
      <p class="auth-brand-tagline">{{ $t("site.description") }}</p>
    </div>

    <div class="auth-card">
      <div class="card">
        <loader v-if="checking" :className="'overlay'" />

        <div class="card-header">
          <div class="title-wrap items-center">
            <h1 class="auth-title">{{ $t("pages.documents.view.title") }}</h1>
            <selectLocale />
          </div>
        </div>

        <div class="card-body">
          <!-- Не удалось загрузить (сбой сети или сервера) -->
          <div v-if="state === 'error'" class="flex flex-col gap-4">
            <alert :className="'danger'">
              <p class="mb-0" role="alert">
                <i class="pi pi-exclamation-circle mr-1" aria-hidden="true"></i>
                {{ $t("pages.documents.view.load_error") }}
              </p>
            </alert>
            <div>
              <button type="button" class="btn btn-primary" @click="loadDocument()">
                <i class="pi pi-refresh"></i>
                {{ $t("pages.auth.sign.retry") }}
              </button>
            </div>
          </div>

          <!-- Вошёл, но не участник документа -->
          <div v-else-if="state === 'denied'" class="flex flex-col gap-4">
            <alert :className="'danger'">
              <p class="mb-0" role="alert">
                <i class="pi pi-lock mr-1" aria-hidden="true"></i>
                {{ $t("pages.documents.view.access_denied") }}
              </p>
            </alert>
            <!-- Кто вошёл — частая причина отказа: вошли не тем ключом -->
            <p v-if="authUserName" class="mb-0 text-sm text-inactive">
              <i class="pi pi-user mr-1" aria-hidden="true"></i>
              {{ $t("pages.documents.view.logged_in_as", { name: authUserName }) }}
            </p>
            <div class="flex flex-wrap gap-2">
              <nuxt-link to="/dashboard" class="btn btn-primary">
                <i class="pi pi-home"></i>
                {{ $t("pages.documents.view.to_dashboard") }}
              </nuxt-link>
              <button type="button" class="btn btn-light" @click="loginAsOther">
                <i class="pi pi-sign-in"></i>
                {{ $t("pages.documents.view.other_account") }}
              </button>
            </div>
          </div>

          <template v-else>
            <div class="flex flex-col gap-3 items-center text-center">
              <p class="mb-0">{{ $t("pages.documents.view.description") }}</p>
              <nuxt-link class="btn btn-primary" :to="authLink">
                <i class="pi pi-sign-in"></i>
                {{ $t("pages.auth.title") }}
              </nuxt-link>
            </div>

            <div class="sign-or my-5">
              <span>{{ $t("or") }}</span>
            </div>

            <!-- Проверка по телефону заблокирована после 10 неверных попыток -->
            <alert v-if="phoneLocked" :className="'danger'">
              <p class="mb-0" role="alert">
                <i class="pi pi-lock mr-1" aria-hidden="true"></i>
                {{ $t("pages.documents.view.locked") }}
              </p>
            </alert>

            <!-- Согласие — до кнопки: сначала соглашаются, затем открывают.
                 Введены все 4 цифры и согласие есть — документ открывается сразу -->
            <form v-else class="flex flex-col gap-4" novalidate @submit.prevent="submitPhone">
              <p :id="`${uid}-hint`" class="field-hint justify-center text-center">
                {{ $t("pages.documents.view.phone_hint") }}
              </p>

              <otpInput
                ref="phoneInput"
                v-model="lastFourNumber"
                :id="`${uid}-phone`"
                :length="4"
                keepLastOnPaste
                :label="$t('pages.documents.view.phone_label')"
                :invalid="Boolean(phoneError)"
                :describedby="phoneError ? `${uid}-hint ${uid}-error` : `${uid}-hint`"
                :disabled="checking"
                @complete="onPhoneComplete"
              />

              <p v-if="phoneError" :id="`${uid}-error`" class="sign-consent-error justify-center text-center mt-0" role="alert">
                <i class="pi pi-exclamation-circle" aria-hidden="true"></i>
                {{ phoneError }}
              </p>

              <div class="sign-consent">
                <label class="custom-radio-checkbox">
                  <input
                    ref="consentInput"
                    v-model="accept"
                    type="checkbox"
                    :aria-invalid="consentMissing ? 'true' : null"
                    :aria-describedby="consentMissing ? `${uid}-consent-error` : null"
                  />
                  <span>
                    <p class="mb-0">
                      {{ $t("pages.auth.consent.text") }}
                      <!-- preventDefault: ссылка открывает политику и не переключает галочку -->
                      <a href="#" @click.prevent="policyModalIsVisible = true">{{ $t("pages.auth.consent.link") }}</a
                      >{{ $t("pages.auth.consent.text_2") }}
                    </p>
                  </span>
                </label>

                <p
                  v-if="consentMissing"
                  :id="`${uid}-consent-error`"
                  class="sign-consent-error"
                  role="alert"
                >
                  <i class="pi pi-exclamation-circle" aria-hidden="true"></i>
                  {{ $t("pages.auth.sign.consent_required") }}
                </p>
              </div>

              <button type="submit" class="btn btn-primary w-full justify-center" :disabled="checking">
                <i class="pi" :class="checking ? 'pi-spin pi-spinner' : 'pi-file'"></i>
                {{ $t("pages.documents.view.open") }}
              </button>
            </form>
          </template>
        </div>
      </div>
    </div>
  </main>

  <!-- Документ -->
  <div v-else class="p-4 lg:p-6">
    <header class="doc-header">
      <div class="doc-header-main">
        <nuxt-link v-if="authUser" to="/dashboard" class="doc-back">
          <i class="pi pi-arrow-left" aria-hidden="true"></i>
          {{ $t("pages.documents.view.to_dashboard") }}
        </nuxt-link>
        <span v-else class="auth-brand-name">
          <span class="db__brand-mark" aria-hidden="true">E</span>
          E-Mediator
        </span>

        <h1 class="doc-title">{{ documentTitle }}</h1>

        <p class="doc-meta">
          <span>{{ typeTitle }}</span>
          <span v-if="createdDate" aria-hidden="true">·</span>
          <span v-if="createdDate">{{ $t("pages.documents.view.created_at", { date: createdDate }) }}</span>
          <span aria-hidden="true">·</span>
          <span class="doc-meta-progress" :class="{ done: signedCount === doc.parties.length }">
            <i class="pi" :class="signedCount === doc.parties.length ? 'pi-check-circle' : 'pi-clock'" aria-hidden="true"></i>
            {{ $t("pages.documents.signed_progress", { signed: signedCount, total: doc.parties.length }) }}
          </span>
        </p>
      </div>

      <div class="doc-actions">
        <button
          v-if="pdfBytes"
          type="button"
          class="btn btn-primary"
          @click="downloadPdf"
        >
          <i class="pi pi-download"></i>
          {{ $t("download_pdf") }}
        </button>
        <!-- Участнику, открывшему документ по телефону, — вход в кабинет -->
        <nuxt-link v-if="!authUser" :to="authLink" class="btn btn-light">
          <i class="pi pi-sign-in"></i>
          {{ $t("pages.documents.view.login") }}
        </nuxt-link>
        <selectLocale />
      </div>
    </header>

    <!-- Подписан всеми — прямо говорим, что документ подлинный и подписи зарегистрированы -->
    <div v-if="allSigned" class="doc-verified" role="status">
      <i class="pi pi-verified" aria-hidden="true"></i>
      <div class="min-w-0">
        <p class="doc-verified-title">{{ $t("pages.documents.view.verified_title") }}</p>
        <p class="doc-verified-text">
          {{ $t("pages.documents.view.verified_text", { date: lastSignedDate }) }}
        </p>
      </div>
    </div>

    <div class="custom-grid">
      <div class="col-span-12 lg:col-span-8">
        <div class="card relative">
          <!-- Подписанного PDF ещё нет -->
          <div v-if="!doc.signed_file" class="doc-notice">
            <i class="pi pi-clock" aria-hidden="true"></i>
            <p class="mb-0">{{ $t("pages.documents.view.not_signed") }}</p>
            <!-- Кого ждём — на телефоне карточки подписантов ниже экрана -->
            <p v-if="waitingNames" class="mb-0 text-sm">
              {{ $t("pages.documents.tab.status.waiting", { names: waitingNames }) }}
            </p>
          </div>

          <div v-else-if="pdfError" class="doc-notice">
            <i class="pi pi-exclamation-circle text-danger" aria-hidden="true"></i>
            <p class="mb-0">{{ pdfError }}</p>
            <button type="button" class="btn btn-light btn-sm" @click="loadPdf">
              <i class="pi pi-refresh"></i>
              {{ $t("pages.auth.sign.retry") }}
            </button>
          </div>

          <template v-else>
            <loader
              v-if="!pdfData"
              :className="'overlay'"
              :showPendingText="true"
              :pendingText="$t('pages.documents.view.loading')"
            />
            <!-- На десктопе PDF почти во весь экран со своей прокруткой; на телефоне —
                 без неё (doc-scroll): листается вся страница, без прокрутки внутри прокрутки -->
            <client-only>
              <div class="lg:[--doc-viewer-h:max(300px,calc(100dvh_-_180px))] min-h-[300px]">
                <scrollFadeContainer
                  v-if="pdfData"
                  :maxHeight="'var(--doc-viewer-h)'"
                  :fadeSize="80"
                  class="doc-scroll"
                >
                  <PdfViewer :source="pdfData" />
                </scrollFadeContainer>
              </div>
            </client-only>
          </template>
        </div>
      </div>

      <div class="col-span-12 lg:col-span-4">
        <!-- Заголовок — над списком, а не первым его пунктом; сколько подписали — в шапке -->
        <h2 class="doc-signers-title">{{ $t("pages.documents.view.signers") }}</h2>
        <ul class="sign-card-list">
          <userSignCard
            v-for="(party, partyIndex) in doc.parties"
            :key="partyIndex"
            :party="party"
            :partyIndex="partyIndex"
            :number="partyNumbers[partyIndex]"
            :othersPending="othersPending"
          />
        </ul>
      </div>
    </div>
  </div>

  <modal
    :show="policyModalIsVisible"
    :onClose="() => (policyModalIsVisible = false)"
    :className="'modal-full'"
    :showLoader="false"
    :closeOnClickSelf="true"
  >
    <template v-slot:header_content>
      <h3>{{ $t("pages.privacy-policy.title") }}</h3>
    </template>
    <template v-slot:body_content>
      <content />
    </template>
  </modal>
</template>

<script setup>
import { useRoute } from "vue-router";
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
// Просмотр PDF — отдельным файлом, только когда документ открыли (pdf.js ~2,7 МБ)
import { PdfViewer, loadPdfViewer } from "../utils/pdfViewer";
import { isChunkLoadError } from "../utils/chunkError";
import selectLocale from "../components/ui/selectLocale.vue";
import loader from "../components/ui/loader.vue";
import alert from "../components/ui/alert.vue";
import scrollFadeContainer from "../components/ui/scrollFadeContainer.vue";
import otpInput from "../components/ui/otpInput.vue";
import { signerNames } from "../utils/signers";
import userSignCard from "../components/documents/userSignCard.vue";
import modal from "../components/ui/modal.vue";
import content from "../components/privacy-policy/content.vue";
import { uniqueId } from "../utils/uniqueId";

const route = useRoute();
const config = useRuntimeConfig();
const nuxtApp = useNuxtApp();
const { $axiosPlugin } = nuxtApp;
const { t, localeProperties } = useI18n();
const toast = useToast();
const sanctumAppConfig = useSanctumAppConfig();

const authUser = useSanctumUser();
const uuid = String(route.query.q || "");
const uid = uniqueId("document");

// loading — первая загрузка, gate — нужен вход или телефон, denied — вошёл, но не участник,
// error — сбой загрузки, view — документ открыт
const state = ref("loading");
const checking = ref(false);
const doc = ref(null);

const lastFourNumber = ref("");
// Цифры, с которыми доступ подтвердился, — для загрузки PDF
const verifiedPhone = ref("");
const phoneError = ref(null);
const phoneLocked = ref(false);
const phoneInput = ref(null);

const pdfData = ref(null);
// Копия файла для скачивания: просмотрщик PDF может забрать (detach) свой буфер
const pdfBytes = ref(null);
const pdfError = ref(null);

const policyModalIsVisible = ref(false);

const authLink = computed(() => `/auth?redirect=${encodeURIComponent(`/document?q=${uuid}`)}`);

/* ---------- Сведения о документе ---------- */

const typeTitle = computed(() =>
  doc.value ? t(`pages.documents.${doc.value.type}.title`) : "",
);

const documentTitle = computed(() => doc.value?.title || typeTitle.value || t("pages.documents.view.title"));

const createdDate = computed(() => {
  if (!doc.value?.created_at) return "";
  const date = new Date(doc.value.created_at);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleDateString(localeProperties.value.code === "kk" ? "kk-KZ" : "ru-RU");
});

// «Сторона N» без учёта медиатора — как в тексте документа
const partyNumbers = computed(() => {
  let count = 0;
  return (doc.value?.parties || []).map((party) => (party.is_mediator === 1 ? null : ++count));
});

// Кто-то из сторон (не медиатор) ещё не подписал — медиатор подпишет после них
const othersPending = computed(() =>
  (doc.value?.parties || []).some((party) => party.is_mediator !== 1 && !party.is_signed),
);

const signedCount = computed(
  () => doc.value?.parties.filter((party) => party.is_signed).length || 0,
);

const allSigned = computed(
  () => Boolean(doc.value?.parties.length) && signedCount.value === doc.value.parties.length,
);

const dateLocale = () => (localeProperties.value.code === "kk" ? "kk-KZ" : "ru-RU");

// Дата последней подписи — когда документ стал подписан всеми
const lastSignedDate = computed(() => {
  const last = (doc.value?.parties || []).map((party) => party.signed_at).filter(Boolean).sort().pop();
  const date = last ? new Date(last) : null;

  return date && !Number.isNaN(date.getTime()) ? date.toLocaleDateString(dateLocale()) : "";
});

// Кого ждём, пока документ подписан не всеми
const waitingNames = computed(() =>
  signerNames(
    (doc.value?.parties || []).filter((party) => !party.is_signed),
    (count) => t("pages.documents.tab.status.and_more", { count }),
  ),
);

// Кто вошёл — для объяснения отказа в доступе
const authUserName = computed(() =>
  [authUser.value?.last_name, authUser.value?.first_name].filter(Boolean).join(" "),
);

useHead({
  title: computed(() => (state.value === "view" ? documentTitle.value : t("pages.documents.view.title"))),
  meta: [{ name: "description", content: computed(() => t("site.description")) }],
});

/* ---------- Доступ ---------- */

// Коды ответов бэкенда (DocumentController)
const CODE_NOT_PARTY = 4901;
const CODE_WRONG_PHONE = 4902;

const loadDocument = async (phone = "") => {
  if (state.value !== "loading") checking.value = true;
  phoneError.value = null;

  try {
    const res = await $axiosPlugin.get(`document/get/${uuid}`, {
      params: phone ? { phone } : {},
    });

    doc.value = res.data;
    verifiedPhone.value = phone;
    state.value = "view";

    if (res.data.signed_file) loadPdf();
  } catch (err) {
    const status = err?.response?.status;
    const data = err?.response?.data || {};

    if (status === 404) {
      navigateTo({ path: "/error", query: { status: 404, message: data.message } });
      return;
    }

    if (status === 403 && data.code === CODE_NOT_PARTY) {
      state.value = "denied";
    } else if (status === 401) {
      state.value = "gate";
    } else if ((status === 403 || status === 422) && data.code === CODE_WRONG_PHONE) {
      state.value = "gate";
      phoneError.value =
        status === 422
          ? t("pages.documents.view.phone_format")
          : t("pages.documents.view.wrong_phone", { left: data.attempts_left });
      // Неверные цифры — очищаем ячейки, чтобы сразу ввести заново
      lastFourNumber.value = "";
      focusPhone();
    } else if (status === 423) {
      state.value = "gate";
      phoneLocked.value = true;
    } else if (status === 429) {
      state.value = "gate";
      phoneError.value = t("pages.documents.view.too_many");
    } else {
      state.value = "error";
    }
  } finally {
    checking.value = false;
  }
};

const focusPhone = async () => {
  await nextTick();
  phoneInput.value?.focus();
};

/* ---------- Согласие и телефон ---------- */

const accept = ref(false);
const consentMissing = ref(false);
const consentInput = ref(null);

watch(accept, (value) => {
  if (value) consentMissing.value = false;
});

// Начали вводить заново — прежняя ошибка уже не о них (очистка после ошибки её не стирает)
watch(lastFourNumber, (value) => {
  if (value) phoneError.value = null;
});

// Все 4 цифры введены: согласие есть — открываем сразу, нет — ждём галочку и кнопку
const onPhoneComplete = () => {
  if (accept.value) submitPhone();
};

const submitPhone = async () => {
  if (checking.value) return;

  if (!/^\d{4}$/.test(lastFourNumber.value)) {
    phoneError.value = t("pages.documents.view.phone_format");
    focusPhone();
    return;
  }

  if (!accept.value) {
    consentMissing.value = true;
    await nextTick();
    consentInput.value?.focus();
    return;
  }

  loadDocument(lastFourNumber.value);
};

// Вошёл не тот человек: выходим и ведём на вход с возвратом к документу
const loginAsOther = async () => {
  checking.value = true;

  try {
    await $axiosPlugin.post("/auth/logout");
  } catch (err) {
    /* токен мог уже истечь — всё равно выходим локально */
  }

  await sanctumAppConfig.tokenStorage.set(nuxtApp, undefined);
  delete $axiosPlugin.defaults.headers.common["Authorization"];
  authUser.value = null;
  checking.value = false;

  navigateTo(authLink.value);
};

/* ---------- PDF ---------- */

const loadPdf = async () => {
  pdfError.value = null;
  pdfData.value = null;

  try {
    // Файл и просмотрщик грузятся параллельно — просмотрщик не добавляет ожидания
    const [res] = await Promise.all([
      $axiosPlugin.get(
        `${config.public.apiBase}/document/get_file/${doc.value.type}/signed/${uuid}`,
        {
          params: verifiedPhone.value ? { phone: verifiedPhone.value } : {},
          responseType: "arraybuffer",
        },
      ),
      loadPdfViewer(),
    ]);

    pdfBytes.value = res.data.slice(0);
    pdfData.value = res.data;
  } catch (err) {
    console.error("[document] PDF load failed:", err);

    // Вкладка со старой сборкой (после выкладки): просмотрщик не подгрузится,
    // пока страницу не перезагрузить. Защита от цикла — внутри reloadNuxtApp
    if (isChunkLoadError(err)) reloadNuxtApp();

    pdfError.value =
      err?.response?.status === 429
        ? t("pages.documents.view.too_many")
        : t("pages.documents.view.load_error");
  }
};

// Имя файла — по названию и дате документа, а не uuid
const fileName = () => {
  const base = [documentTitle.value, createdDate.value].filter(Boolean).join(" ");
  const safe = base.replace(/[\\/:*?"<>|]+/g, "").replace(/\s+/g, " ").trim();
  return `${safe || uuid}.pdf`;
};

const downloadPdf = () => {
  try {
    const url = URL.createObjectURL(new Blob([pdfBytes.value], { type: "application/pdf" }));
    const link = document.createElement("a");

    link.href = url;
    link.download = fileName();
    document.body.appendChild(link);
    link.click();
    link.remove();

    // Даём браузеру начать скачивание, затем освобождаем память
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (err) {
    toast.error({ title: t("pages.documents.view.download_error") });
  }
};

onMounted(() => {
  if (!uuid) {
    navigateTo({ path: "/error", query: { status: 404 } });
    return;
  }

  loadDocument();
});

onBeforeUnmount(() => {
  pdfData.value = null;
  pdfBytes.value = null;
});
</script>
