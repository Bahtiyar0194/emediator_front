<template>
  <loader v-if="pending" className="overlay" />
  <div class="card-header">
    <div class="title-wrap items-center">
      <h3>{{ $t("pages.auth.title") }}</h3>
      <selectLocale />
    </div>
  </div>
  <div class="card-body">
    <signButtons
      :mode="'auth'"
      :signError="signError"
      :signQR="authQR"
      :signWithNCALayer="signWithNCALayer"
      :getQR="getQR"
      :clearQR="clearQR"
      :retry="retry"
    />
  </div>
</template>

<script setup>
import { NCALayerClient } from "ncalayer-js-client";
import { connectNCALayer } from "../utils/ncaLayer";
import loader from "../components/ui/loader.vue";
import selectLocale from "../components/ui/selectLocale.vue";
import signButtons from "../components/sign/signButtons.vue";
import { useRoute } from "nuxt/app";
import { onMounted } from "vue";

const route = useRoute();

const { t, localeProperties } = useI18n();
const { $axiosPlugin } = useNuxtApp();
const { login } = useSanctumAuth();

const authQR = ref(null);
const nonce = ref(null);
const pending = ref(true);
const signError = ref(null);
const ncaLayer = ref(null);

useHead({
  title: t("pages.auth.title"),
  meta: [{ name: "description", content: t("site.description") }],
});

definePageMeta({
  layout: "auth",
  middleware: ["sanctum:guest"],
});

// Nonce у SIGEX живёт недолго: берём свежий прямо перед входом,
// а не при открытии страницы — иначе после ожидания вход не проходит
const getNonce = async () => {
  nonce.value = null;

  try {
    const res = await $axiosPlugin.post("/auth/get_token");

    if (res.data.message || !res.data.nonce) {
      signError.value = {
        message: t("errors.signature_was_not_accept"),
        description: res.data.message,
        status: res.status,
      };
      return false;
    }

    nonce.value = res.data.nonce;
    return true;
  } catch (err) {
    signError.value = {
      message: t("errors.server_error"),
      description: err?.response?.data?.message || err?.message,
      status: err?.response?.status || null,
    };
    return false;
  }
};

const auth = async (nonce, signature) => {
  try {
    await login({
      lang: localeProperties.value.code,
      sigex: {
        nonce: nonce,
        signature: signature,
        external: true,
      },
    }).then(() => {
      const sanctumToken = useCookie("sanctum.token.cookie");

      if (sanctumToken.value) {
        $axiosPlugin.defaults.headers.common["Authorization"] =
          "Bearer " + sanctumToken.value;
      }
    });
  } catch (err) {
    signError.value = {
      message: t("errors.server_error"),
      description: err?.response?.data?.message || err?.message,
      status: err?.response?.status || null,
    };
    pending.value = false;
  }
};

const signWithNCALayer = async () => {
  pending.value = true;

  try {
    await connectNCALayer(ncaLayer);
  } catch (err) {
    signError.value = {
      message: t("errors.failed_to_connect_ncalayer"),
      description: err.toString(),
      status: null,
    };
    pending.value = false;
    return;
  }

  if (!(await getNonce())) {
    pending.value = false;
    return;
  }

  let base64EncodedSignature;
  try {
    base64EncodedSignature = await ncaLayer.value.basicsSignCMS(
      NCALayerClient.basicsStorageAll,
      nonce.value, // здесь поддерживаются String | ArrayBuffer | Blob | File, строки интерпретируются как Base64
      NCALayerClient.basicsCMSParamsDetached,
      NCALayerClient.basicsSignerAuthAny, // здесь используется ключ авторизации
    );
  } catch (err) {
    // Отмена в окне NCALayer — не ошибка: просто остаёмся на выборе способа
    if (!err.canceledByUser) {
      signError.value = {
        message: t("an_error_occurred"),
        description: err.toString(),
        status: null,
      };
    }
    pending.value = false;
    return;
  }

  auth(nonce.value, base64EncodedSignature[0] || base64EncodedSignature);
};

const getQR = async () => {
  pending.value = true;

  if (!(await getNonce())) {
    pending.value = false;
    return;
  }

  await $axiosPlugin
    .post("/auth/get_qr", {
      data: nonce.value,
      mode: "auth",
    })
    .then((res) => {
      if (res.data.message) {
        signError.value = {
          message: t("errors.server_error"),
          description: res.data.message,
          status: res.status,
        };
        pending.value = false;
        return;
      }

      sendQR(res.data.dataURL);

      authQR.value = res.data;
      pending.value = false;
    })
    .catch((err) => {
      signError.value = {
        message: t("errors.server_error"),
        description: err?.response?.data?.message || err?.message,
        code: err?.response?.data?.code,
        status: err?.response?.status || null,
      };
      pending.value = false;
      return;
    });
};

const sendQR = async (dataURL) => {
  await $axiosPlugin
    .post("/auth/send_qr", {
      url: dataURL,
      data: nonce.value,
      title: {
        nameEn: "Authentication on portal Emediator.kz",
        nameRu: "Вход в личный кабинет на портале Emediator.kz",
        nameKz: "Emediator.kz порталындағы жеке кабинетке өту",
      },
    })
    .then((res) => {
      if (res.data.url) {
        signQR(res.data.url);
      }
    })
    .catch((err) => {
      signError.value = {
        message: t("errors.server_error"),
        description: err?.response?.data?.message || err?.message,
        code: err?.response?.data?.code,
        status: err?.response?.status || null,
      };
      pending.value = false;
      return;
    });
};

const signQR = async (signURL) => {
  pending.value = true;

  await $axiosPlugin
    .post("/auth/sign_qr", {
      url: signURL,
      data: nonce.value,
      lang: localeProperties.value.code,
      mode: "auth",
    })
    .then((res) => {
      if (res.data.message) {
        signError.value = {
          message: t("errors.server_error"),
          description: res.data.message,
          status: res.status,
        };
        return;
      }

      if (res.data.token) {
        const sanctumToken = useCookie("sanctum.token.cookie");

        sanctumToken.value = res.data.token;

        if (sanctumToken.value) {
          $axiosPlugin.defaults.headers.common["Authorization"] =
            "Bearer " + sanctumToken.value;

          setTimeout(() => {
            window.location.href = "/dashboard";
          }, 300);
        }
      }
    })
    .catch((err) => {
      signError.value = {
        message: t("errors.server_error"),
        description: err?.response?.data?.message || err?.message,
        code: err?.response?.data?.code,
        status: err?.response?.status || null,
      };
      pending.value = false;
      return;
    });
};

// Новый nonce возьмём при следующем выборе способа
const clearQR = () => {
  authQR.value = null;
};

const retry = () => {
  // Ошибка входа по ссылке из приложения eGov — убираем токен из адреса
  if (route.query.t) {
    window.location.href = "/auth";
    return;
  }

  signError.value = null;
  authQR.value = null;
  nonce.value = null;
  pending.value = false;
};

const authByToken = async (token) => {
  pending.value = true;

  await $axiosPlugin
    .post("/auth/by_token", {
      token: token,
      lang: localeProperties.value.code,
    })
    .then((res) => {
      if (res.data.message) {
        signError.value = {
          message: t("errors.server_error"),
          description: res.data.message,
          status: res.status,
        };
        return;
      }

      if (res.data.token) {
        const sanctumToken = useCookie("sanctum.token.cookie");

        sanctumToken.value = res.data.token;

        if (sanctumToken.value) {
          $axiosPlugin.defaults.headers.common["Authorization"] =
            "Bearer " + sanctumToken.value;

          setTimeout(() => {
            window.location.href = "/dashboard";
          }, 300);
        }
      }
    })
    .catch((err) => {
      signError.value = {
        message: t("errors.server_error"),
        description: err?.response?.data?.message || err?.message,
        code: err?.response?.data?.code,
        status: err?.response?.status || null,
      };
      pending.value = false;
      return;
    });
};

onMounted(() => {
  if (route.query.t) {
    authByToken(route.query.t);
  } else {
    pending.value = false;
  }
});
</script>
