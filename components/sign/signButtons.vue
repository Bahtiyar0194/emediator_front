<template>
  <!-- Ошибка: понятный текст, технические подробности свёрнуты, повтор без перезагрузки -->
  <div v-if="signError" class="sign-error">
    <alert :className="'danger'">
      <p class="mb-0 font-medium" role="alert">
        <i class="ph ph-warning-circle mr-1" aria-hidden="true"></i>
        {{ signError.message }}
      </p>
    </alert>

    <!-- Подписал не тот человек: показываем, кто должен подписать -->
    <template v-if="isIinMismatch">
      <p class="font-medium mb-0">
        {{ $t("errors.sigex.iin") }}
      </p>

      <p class="text-inactive mb-0">
        {{ $t("pages.documents.parties") }}:
        <b>{{ props.document[props.docMode].parties.length }}</b>
      </p>

      <ul class="list-group sm mb-0">
        <li
          v-for="(party, partyIndex) in props.document[props.docMode].parties"
          :key="partyIndex"
        >
          <div class="flex flex-col gap-1">
            <span class="text-inactive text-xs">{{ signerTitle(party, partyIndex) }}:</span>
            <b>{{ fullName(signerPerson(party)) }}</b>
            <div class="flex flex-wrap gap-1">
              <span class="text-inactive text-xs">{{ $t("form.iin.title") }}:</span>
              <b class="text-xs">{{ signerPerson(party).iin }}</b>
            </div>
          </div>
        </li>
      </ul>
    </template>

    <details v-if="signError.description || signError.code" class="sign-details">
      <summary>{{ $t("pages.auth.sign.details") }}</summary>
      <p v-if="signError.description" class="mb-0">{{ signError.description }}</p>
      <p v-if="signError.code" class="mb-0">
        {{ $t("pages.auth.sign.error_code", { code: signError.code }) }}
      </p>
    </details>

    <div>
      <button type="button" class="btn btn-primary" @click="props.retry">
        <i class="ph ph-arrows-clockwise"></i>
        {{ $t("pages.auth.sign.retry") }}
      </button>
    </div>
  </div>

  <!-- QR код получен: на телефоне — сначала кнопки приложений, на компьютере — только QR -->
  <div v-else-if="signQR" class="sign-qr">
    <div>
      <button type="button" class="btn btn-light btn-sm" @click="props.clearQR">
        <i class="ph ph-arrow-left"></i>
        {{ $t("back") }}
      </button>
    </div>

    <template v-if="isMobile">
      <p class="font-medium mb-0">{{ $t("pages.auth.sign.choose_app") }}</p>

      <div class="sign-apps">
        <a class="sign-app" :href="signQR.eGovMobileLaunchLink">
          <i class="ph ph-device-mobile" aria-hidden="true"></i>
          <span class="sign-app-info">
            <span class="sign-app-title">{{ $t("pages.auth.select_links.item_1") }}</span>
            <span class="sign-app-hint">{{ $t("pages.auth.select_links.item_1_hint") }}</span>
          </span>
          <i class="ph ph-arrow-square-out sign-app-arrow" aria-hidden="true"></i>
        </a>
        <a class="sign-app" :href="signQR.eGovBusinessLaunchLink">
          <i class="ph ph-briefcase" aria-hidden="true"></i>
          <span class="sign-app-info">
            <span class="sign-app-title">{{ $t("pages.auth.select_links.item_2") }}</span>
            <span class="sign-app-hint">{{ $t("pages.auth.select_links.item_2_hint") }}</span>
          </span>
          <i class="ph ph-arrow-square-out sign-app-arrow" aria-hidden="true"></i>
        </a>
      </div>

      <div class="sign-or">
        <span>{{ $t("pages.auth.sign.qr_scan_other") }}</span>
      </div>
    </template>

    <p v-else class="font-medium text-center mb-0">{{ $t("pages.auth.sign.qr_scan") }}</p>

    <!-- Код устарел: сам QR не показываем, предлагаем новый -->
    <div v-if="qrState === 'expired'" class="sign-qr-expired" role="status">
      <i class="ph ph-clock" aria-hidden="true"></i>
      <p class="mb-0">{{ $t("pages.auth.sign.qr_expired") }}</p>
      <button v-if="props.refreshQR" type="button" class="btn btn-primary btn-sm" @click="props.refreshQR">
        <i class="ph ph-arrows-clockwise"></i>
        {{ $t("pages.auth.sign.qr_refresh") }}
      </button>
    </div>

    <template v-else>
      <img
        class="sign-qr-image"
        :class="{ dimmed: qrState === 'confirm' }"
        :src="'data:image/png;base64,' + signQR.qrCode"
        :alt="$t('pages.auth.sign.qr_alt')"
      />

      <!-- Отсканировали — ждём подтверждения в приложении -->
      <p class="sign-waiting" :class="{ confirm: qrState === 'confirm' }" role="status">
        <i class="ph ph-spin ph-spinner-gap" aria-hidden="true"></i>
        {{ qrState === "confirm" ? $t("pages.auth.sign.qr_confirm") : $t("pages.auth.sign.qr_waiting") }}
      </p>
    </template>

    <p class="text-center text-sm mb-0">
      <a :href="egovAppsUrl" target="_blank" rel="noopener noreferrer">
        {{ $t("pages.auth.sign.get_app") }}
        <i class="ph ph-arrow-square-out text-xs" aria-hidden="true"></i>
      </a>
    </p>
  </div>

  <!-- Выбор способа: согласие сверху, затем способы для этого устройства -->
  <div v-else class="sign-methods">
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
            <a href="#" @click.prevent="openPolicyModal()">{{ $t("pages.auth.consent.link") }}</a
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
        <i class="ph ph-warning-circle" aria-hidden="true"></i>
        {{ $t("pages.auth.sign.consent_required") }}
      </p>
    </div>

    <!-- Телефон: приложение eGov на этом устройстве (QR для другого — на следующем экране) -->
    <button
      v-if="isMobile"
      type="button"
      class="sign-method"
      :class="{ locked: !accept }"
      :aria-disabled="accept ? null : 'true'"
      @click="run(props.getQR)"
    >
      <img src="/img/auth/qrcode.svg" alt="" width="44" height="44" />
      <span class="sign-method-title">{{ $t("pages." + props.mode + ".sign.sign_with_app") }}</span>
      <span class="sign-method-hint">{{ $t("pages.auth.sign.sign_with_app_description") }}</span>
    </button>

    <!-- Компьютер: NCALayer или QR код для телефона — в ряд, чтобы страница входа помещалась на экран -->
    <div v-else class="sign-method-grid">
      <button
        type="button"
        class="sign-method"
        :class="{ locked: !accept }"
        :aria-disabled="accept ? null : 'true'"
        @click="run(props.signWithNCALayer)"
      >
        <img src="/img/auth/ncalayer-banner.png" alt="" width="64" />
        <span class="sign-method-title">{{ $t("pages." + props.mode + ".sign.sign_with_ncalayer") }}</span>
        <span class="sign-method-hint">{{ $t("pages.auth.sign.sign_with_ncalayer_description") }}</span>
      </button>

      <button
        type="button"
        class="sign-method"
        :class="{ locked: !accept }"
        :aria-disabled="accept ? null : 'true'"
        @click="run(props.getQR)"
      >
        <img src="/img/auth/qrcode.svg" alt="" width="44" height="44" />
        <span class="sign-method-title">{{ $t("pages." + props.mode + ".sign.sign_with_qr_code") }}</span>
        <span class="sign-method-hint">{{ $t("pages.auth.sign.sign_with_qr_code_description") }}</span>
      </button>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, ref, toRefs, watch } from "vue";
import alert from "../ui/alert.vue";
import { useIsMobile } from "../../composables/useIsMobile";
import { uniqueId } from "../../utils/uniqueId";

const { t, localeProperties } = useI18n();

const props = defineProps({
  mode: {
    type: String,
    required: true,
  },
  signError: {
    required: true,
  },
  signQR: {
    required: true,
  },
  signWithNCALayer: {
    type: Function,
    required: true,
  },
  getQR: {
    type: Function,
    required: true,
  },
  clearQR: {
    type: Function,
    required: true,
  },
  // Сбросить ошибку и вернуться к выбору способа
  retry: {
    type: Function,
    required: true,
  },
  // Экран QR: waiting — ждём сканирования, confirm — ждём подтверждения в приложении, expired — код устарел
  qrState: {
    type: String,
    default: "waiting",
  },
  // Получить новый QR код вместо устаревшего (если не передан — кнопки нет, остаётся «Назад»)
  refreshQR: {
    type: Function,
    default: null,
  },

  document: {
    type: Object,
    required: false,
    default: null,
  },

  docMode: {
    type: String,
    required: false,
    default: "",
  },
});

const openPolicyModal = inject("openPolicyModal");

const { signError, signQR, qrState } = toRefs(props);

const uid = uniqueId("sign");
const isMobile = useIsMobile();

/* ---------- Согласие ---------- */

const accept = ref(false);
const consentMissing = ref(false);
const consentInput = ref(null);

watch(accept, (value) => {
  if (value) consentMissing.value = false;
});

// Без согласия способ не запускаем: показываем причину и ведём к галочке
const run = async (action) => {
  if (!accept.value) {
    consentMissing.value = true;
    await nextTick();
    consentInput.value?.focus();
    return;
  }

  action();
};

/* ---------- Экран QR ---------- */

const egovAppsUrl = computed(
  () =>
    `https://egov.kz/cms/${localeProperties.value.code === "kk" ? "kk" : "ru"}/information/mobile/mobile_application`,
);

/* ---------- Ошибка ---------- */

const sigexErrorMessages = [
  "Signature does not conform to document settings requirements",
  "Signature violates IIN uniqueness requirement configured in the document settings",
];

const isIinMismatch = computed(
  () =>
    Boolean(props.document && props.docMode && props.document[props.docMode]) &&
    typeof signError.value?.description === "string" &&
    sigexErrorMessages.some((msg) => signError.value.description.trim().includes(msg)),
);

const hasAttorney = (party) => party.data?.attorney?.includes === true;

// Кто подписывает за сторону: представитель или она сама
const signerPerson = (party) => (hasAttorney(party) ? party.data.attorney.person : party);

const signerTitle = (party, partyIndex) => {
  if (party.is_mediator === 1) return t("pages.documents.mediator.title");

  return hasAttorney(party)
    ? t("form.attorney.representative", { index: partyIndex + 1 })
    : t("pages.documents.party_num", { num: partyIndex + 1 });
};

const fullName = (person) =>
  [person?.last_name, person?.first_name, person?.given_name].filter(Boolean).join(" ");
</script>
