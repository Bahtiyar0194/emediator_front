<template>
  <loader
    v-if="pending"
    className="overlay"
    :showPendingText="Boolean(pendingText)"
    :pendingText="pendingText"
  />
  <div class="card-header">
    <div class="title-wrap items-center">
      <h1 class="auth-title">{{ $t("pages.auth.title") }}</h1>
      <selectLocale />
    </div>
  </div>
  <div class="card-body">
    <signButtons
      :mode="'auth'"
      :signError="signError"
      :signQR="authQR"
      :qrState="qrState"
      :signWithNCALayer="signWithNCALayer"
      :getQR="getQR"
      :refreshQR="getQR"
      :clearQR="clearQR"
      :retry="retry"
    />

    <!-- Для новичков: аккаунт не нужно создавать заранее, и где взять ЭЦП -->
    <div v-if="!authQR && !signError" class="auth-help">
      <p class="mb-0">
        <i class="ph ph-user-plus" aria-hidden="true"></i>
        {{ $t("pages.auth.help.first_login") }}
      </p>
      <p class="mb-0">
        <i class="ph ph-key" aria-hidden="true"></i>
        <span>
          {{ $t("pages.auth.help.no_eds") }}
          <a :href="edsHelpUrl" target="_blank" rel="noopener noreferrer">
            {{ $t("pages.auth.help.get_eds") }}
            <i class="ph ph-arrow-square-out text-xs" aria-hidden="true"></i>
          </a>
        </span>
      </p>
    </div>
  </div>
</template>

<script setup>
import { NCALayerClient } from "ncalayer-js-client";
import { connectNCALayer } from "../utils/ncaLayer";
import { EGOV_AUTH_DOCUMENT_TITLE } from "../utils/egovSign";
import loader from "../components/ui/loader.vue";
import selectLocale from "../components/ui/selectLocale.vue";
import signButtons from "../components/sign/signButtons.vue";
import { useRoute } from "nuxt/app";
import { computed, onBeforeUnmount, onMounted, ref } from "vue";

const route = useRoute();

const { t, localeProperties } = useI18n();
const nuxtApp = useNuxtApp();
const { $axiosPlugin } = nuxtApp;
const { login, refreshIdentity } = useSanctumAuth();
const sanctumAppConfig = useSanctumAppConfig();

const authQR = ref(null);
// Экран QR: waiting — ждём сканирования, confirm — отсканирован, ждём подтверждения, expired — устарел
const qrState = ref("waiting");
const nonce = ref(null);
const pending = ref(true);
const pendingText = ref("");
const signError = ref(null);
const ncaLayer = ref(null);

// Заголовок вкладки — на текущем языке
useHead({
  title: computed(() => t("pages.auth.title")),
  meta: [{ name: "description", content: computed(() => t("site.description")) }],
});

definePageMeta({
  layout: "auth",
  middleware: ["sanctum:guest"],
});

const edsHelpUrl = computed(
  () => `https://egov.kz/cms/${localeProperties.value.code === "kk" ? "kk" : "ru"}/services/pass_onlineecp`,
);

/* ---------- Загрузка ---------- */

const startPending = (key) => {
  pending.value = true;
  pendingText.value = key ? t(`pages.auth.progress.${key}`) : "";
};

const stopPending = () => {
  pending.value = false;
  pendingText.value = "";
};

/* ---------- Попытки входа ---------- */

// Каждая попытка (NCALayer или QR) получает номер и свой AbortController.
// «Назад», «Попробовать снова» и новая попытка отменяют прежнюю:
// её запросы прерываются, а поздние ответы — игнорируются.
let attemptId = 0;
let controller = null;
let qrTimer = null;

// Сколько показываем QR код: и nonce, и QR код у SIGEX живут недолго
const QR_LIFETIME_MS = 4 * 60 * 1000;

const cancelAttempt = () => {
  attemptId++;
  controller?.abort();
  controller = null;
  clearTimeout(qrTimer);
  qrTimer = null;
};

const startAttempt = () => {
  cancelAttempt();
  controller = new AbortController();
  return attemptId;
};

const isCurrent = (id) => id === attemptId;

const isAborted = (err) => err?.code === "ERR_CANCELED" || err?.name === "CanceledError" || err?.name === "AbortError";

onBeforeUnmount(cancelAttempt);

/* ---------- Ошибки ---------- */

const describe = (value) => {
  if (value == null || value === "") return undefined;
  return typeof value === "string" ? value : JSON.stringify(value);
};

// Понятный текст ошибки по ответу сервера (axios или запрос sanctum), подробности — отдельно
const toSignError = (err) => {
  const response = err?.response;
  const data = response?.data ?? response?._data ?? err?.data ?? {};
  const status = response?.status ?? err?.statusCode ?? null;
  const code = data?.code;

  let message;

  if (!response && !status) {
    message = t("errors.network_error");
  } else if (code === 4570) {
    message = data.message || t("pages.auth.errors.blocked");
  } else if (code === 4556 || code === 4557) {
    message = t("pages.auth.errors.signature_rejected");
  } else if (code === 4800) {
    message = t("pages.auth.errors.link_expired");
  } else if (status >= 500) {
    message = t("errors.server_error");
  } else {
    message = t("an_error_occurred");
  }

  return {
    message,
    description: describe(data?.message) || err?.message,
    code,
    status,
  };
};

const showError = (error) => {
  cancelAttempt();
  signError.value = error;
  stopPending();
};

/* ---------- Куда вернуть после входа ---------- */

// Страница, которую человек открывал до входа (?redirect=). Для входа через приложение eGov
// запоминаем её: оттуда человек возвращается по ссылке /auth?t=… уже без ?redirect=
const REDIRECT_KEY = "auth_redirect";

const safePath = (path) =>
  typeof path === "string" && path.startsWith("/") && !path.startsWith("//") ? path : null;

const rememberRedirect = () => {
  try {
    const path = safePath(route.query.redirect);
    path ? localStorage.setItem(REDIRECT_KEY, path) : localStorage.removeItem(REDIRECT_KEY);
  } catch (err) {
    /* хранилище недоступно — вернём в кабинет */
  }
};

const takeRedirect = () => {
  let stored = null;

  try {
    stored = safePath(localStorage.getItem(REDIRECT_KEY));
    localStorage.removeItem(REDIRECT_KEY);
  } catch (err) {
    /* хранилище недоступно */
  }

  return safePath(route.query.redirect) || stored || "/dashboard";
};

// Токен получен (QR или ссылка из приложения) — входим так же, как login() у sanctum, без перезагрузки
const completeLogin = async (token) => {
  startPending("signing_in");

  try {
    await sanctumAppConfig.tokenStorage.set(nuxtApp, token);
    $axiosPlugin.defaults.headers.common["Authorization"] = "Bearer " + token;
    await refreshIdentity();
    await navigateTo(takeRedirect(), { replace: true });
  } catch (err) {
    showError(toSignError(err));
  }
};

/* ---------- Nonce ---------- */

// Nonce у SIGEX живёт недолго: берём свежий прямо перед входом,
// а не при открытии страницы — иначе после ожидания вход не проходит
const getNonce = async (id) => {
  nonce.value = null;

  try {
    const res = await $axiosPlugin.post("/auth/get_token", {}, { signal: controller?.signal });

    if (!isCurrent(id)) return false;

    if (res.data.message || !res.data.nonce) {
      showError({
        message: t("errors.signature_was_not_accept"),
        description: describe(res.data.message),
        status: res.status,
      });
      return false;
    }

    nonce.value = res.data.nonce;
    return true;
  } catch (err) {
    if (isCurrent(id) && !isAborted(err)) showError(toSignError(err));
    return false;
  }
};

/* ---------- NCALayer ---------- */

const signWithNCALayer = async () => {
  const id = startAttempt();
  startPending("ncalayer_connect");

  try {
    await connectNCALayer(ncaLayer);
  } catch (err) {
    if (!isCurrent(id)) return;
    showError({
      message: t("errors.failed_to_connect_ncalayer"),
      description: err.toString(),
      status: null,
    });
    return;
  }

  if (!(await getNonce(id))) return;

  startPending("ncalayer_sign");

  let base64EncodedSignature;
  try {
    base64EncodedSignature = await ncaLayer.value.basicsSignCMS(
      NCALayerClient.basicsStorageAll,
      nonce.value, // здесь поддерживаются String | ArrayBuffer | Blob | File, строки интерпретируются как Base64
      NCALayerClient.basicsCMSParamsDetached,
      NCALayerClient.basicsSignerAuthAny, // здесь используется ключ авторизации
    );
  } catch (err) {
    if (!isCurrent(id)) return;

    // Отмена в окне NCALayer — не ошибка: просто остаёмся на выборе способа
    if (err.canceledByUser) {
      cancelAttempt();
      stopPending();
      return;
    }

    showError({
      message: t("an_error_occurred"),
      description: err.toString(),
      status: null,
    });
    return;
  }

  if (!isCurrent(id)) return;

  startPending("verifying");

  try {
    // login() сам вернёт на запрошенную страницу (?redirect=) или в кабинет
    await login({
      lang: localeProperties.value.code,
      sigex: {
        nonce: nonce.value,
        signature: base64EncodedSignature[0] || base64EncodedSignature,
        external: true,
      },
    });

    const sanctumToken = useCookie("sanctum.token.cookie");

    if (sanctumToken.value) {
      $axiosPlugin.defaults.headers.common["Authorization"] = "Bearer " + sanctumToken.value;
    }
  } catch (err) {
    if (isCurrent(id)) showError(toSignError(err));
  }
};

/* ---------- QR код ---------- */

const getQR = async () => {
  const id = startAttempt();

  signError.value = null;
  authQR.value = null;
  qrState.value = "waiting";
  startPending("qr");
  rememberRedirect();

  if (!(await getNonce(id))) return;

  let res;

  try {
    res = await $axiosPlugin.post(
      "/auth/get_qr",
      { data: nonce.value, mode: "auth" },
      { signal: controller?.signal },
    );
  } catch (err) {
    if (isCurrent(id) && !isAborted(err)) showError(toSignError(err));
    return;
  }

  if (!isCurrent(id)) return;

  if (res.data.message) {
    showError({
      message: t("errors.server_error"),
      description: describe(res.data.message),
      status: res.status,
    });
    return;
  }

  authQR.value = res.data;
  stopPending();

  // Код устарел — предлагаем обновить
  qrTimer = setTimeout(() => {
    if (!isCurrent(id) || qrState.value === "confirm") return;
    expireQR();
  }, QR_LIFETIME_MS);

  sendQR(id, res.data.dataURL);
};

const expireQR = () => {
  // Номер попытки сохраняем за экраном QR: отменяем только запросы
  controller?.abort();
  clearTimeout(qrTimer);
  attemptId++;
  qrState.value = "expired";
};

// Отдаём nonce в SIGEX: запрос ждёт, пока телефон отсканирует код
const sendQR = async (id, dataURL) => {
  let res;

  try {
    res = await $axiosPlugin.post(
      "/auth/send_qr",
      { url: dataURL, data: nonce.value, title: EGOV_AUTH_DOCUMENT_TITLE },
      { signal: controller?.signal },
    );
  } catch (err) {
    if (!isCurrent(id) || isAborted(err)) return;

    // Код так и не отсканировали — SIGEX закрыл ожидание
    expireQR();
    return;
  }

  if (!isCurrent(id) || !res.data.url) return;

  // Телефон отсканировал код — ждём подтверждения в приложении (экран QR остаётся, без затемнения)
  qrState.value = "confirm";
  clearTimeout(qrTimer);
  signQR(id, res.data.url);
};

const signQR = async (id, signURL) => {
  let res;

  try {
    res = await $axiosPlugin.post(
      "/auth/sign_qr",
      {
        url: signURL,
        data: nonce.value,
        lang: localeProperties.value.code,
        mode: "auth",
      },
      { signal: controller?.signal },
    );
  } catch (err) {
    if (isCurrent(id) && !isAborted(err)) showError(toSignError(err));
    return;
  }

  if (!isCurrent(id)) return;

  if (res.data.message || !res.data.token) {
    showError({
      message: t("errors.server_error"),
      description: describe(res.data.message),
      status: res.status,
    });
    return;
  }

  cancelAttempt();
  completeLogin(res.data.token);
};

// «Назад» с экрана QR — отменяем ожидание; новый nonce возьмём при следующем выборе способа
const clearQR = () => {
  cancelAttempt();
  authQR.value = null;
  qrState.value = "waiting";
  stopPending();
};

const retry = () => {
  // Ошибка входа по ссылке из приложения eGov — убираем токен из адреса
  if (route.query.t) {
    window.location.href = "/auth";
    return;
  }

  cancelAttempt();
  signError.value = null;
  authQR.value = null;
  qrState.value = "waiting";
  nonce.value = null;
  stopPending();
};

/* ---------- Возврат из приложения eGov (/auth?t=…) ---------- */

// Подпись в приложении могла ещё не дойти до сервера — коротко подождём
const BY_TOKEN_ATTEMPTS = 15;
const BY_TOKEN_DELAY_MS = 1500;

const authByToken = async (token) => {
  startPending("finishing");

  for (let i = 0; i < BY_TOKEN_ATTEMPTS; i++) {
    let res;

    try {
      res = await $axiosPlugin.post("/auth/by_token", {
        token: token,
        lang: localeProperties.value.code,
      });
    } catch (err) {
      showError(toSignError(err));
      return;
    }

    if (res.data.token) {
      completeLogin(res.data.token);
      return;
    }

    if (res.data.code !== 4801) break;

    await new Promise((resolve) => setTimeout(resolve, BY_TOKEN_DELAY_MS));
  }

  showError({
    message: t("pages.auth.errors.link_expired"),
    code: 4800,
    status: null,
  });
};

onMounted(() => {
  if (route.query.t) {
    authByToken(route.query.t);
  } else {
    stopPending();
  }
});
</script>
