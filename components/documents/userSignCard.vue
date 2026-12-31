<template>
  <li class="sign-card-item">
    <div class="sign-card" :class="[isSigned ? 'signed' : 'pending', { mine: isMine }]">
      <!-- Роль и статус подписи. «Вы» — не здесь, а у имени того, кто подписывает:
           при подписании по доверенности это представитель, а не сторона -->
      <div class="sign-card-head">
        <span class="sign-card-role">{{ roleLabel }}</span>
        <span class="sign-card-status">{{ statusLabel }}</span>
      </div>

      <div class="sign-card-body">
        <!-- Юрлицо: организация, под ней руководитель -->
        <template v-if="isLegal">
          <p class="sign-card-name">{{ party.data.company_name || "—" }}</p>
          <p class="sign-card-meta">
            <span>{{ $t("pages.documents.sign_card.bin") }}</span>
            <b>{{ party.data.bin || "—" }}</b>
          </p>
          <span class="sign-card-sublabel mt-1">
            <i class="ph ph-user" aria-hidden="true"></i>
            {{ $t("pages.documents.sign_card.head") }}
          </span>
        </template>

        <!-- Сторона (при подписании по доверенности — доверитель) -->
        <p class="sign-card-name" :class="{ 'sign-card-name-sm': isLegal }">
          {{ fullName(party) }}
          <span v-if="isMine && !attorneyPerson" class="sign-card-me">{{ $t("pages.documents.sign_card.you") }}</span>
        </p>
        <p class="sign-card-meta">
          <span>{{ $t("form.iin.title") }}</span>
          <b>{{ party.iin || "—" }}</b>
        </p>

        <!-- Представитель — он и подписывает за сторону -->
        <div v-if="attorneyPerson" class="sign-card-attorney" :class="{ signer: isSigned }">
          <span class="sign-card-sublabel">
            <i class="ph ph-user-gear" aria-hidden="true"></i>
            {{ $t("form.attorney.representative", { index: partyNumber }) }}
            <span v-if="!isSigned" class="sign-card-signs">{{ $t("pages.documents.sign_card.signs") }}</span>
          </span>
          <p class="sign-card-name">
            {{ fullName(attorneyPerson) }}
            <span v-if="isMine" class="sign-card-me">{{ $t("pages.documents.sign_card.you") }}</span>
          </p>
          <p class="sign-card-meta">
            <span>{{ $t("form.iin.title") }}</span>
            <b>{{ attorneyPerson.iin || "—" }}</b>
          </p>
        </div>

        <p v-if="party.signed_at" class="sign-card-date">
          <i class="ph ph-calendar-blank" aria-hidden="true"></i>
          <span>{{ signedAt }}</span>
        </p>
      </div>
    </div>
  </li>
</template>

<script setup>
import { computed, toRefs } from "vue";

const { t, localeProperties } = useI18n();
const authUser = useSanctumUser();

const props = defineProps({
  party: {
    type: Object,
    required: true,
  },
  partyIndex: {
    type: Number,
    required: true,
  },
  // Номер стороны без учёта медиатора — как «Сторона-N» в тексте документа.
  // Не передан — считаем по месту в списке
  number: {
    type: Number,
    default: null,
  },
  // Какая-то из сторон (не медиатор) ещё не подписала — медиатор пока ждёт
  othersPending: {
    type: Boolean,
    default: false,
  },
});

const { party } = toRefs(props);

const partyNumber = computed(() => props.number ?? props.partyIndex + 1);

// В кабинете приходит sigex_sign_id, на странице документа — is_signed
const isSigned = computed(() => Boolean(party.value.sigex_sign_id || party.value.is_signed));

const isLegal = computed(() => party.value.data?.is_legal === true);

// Представитель — если сторона подписывает по доверенности
const attorneyPerson = computed(() =>
  party.value.data?.attorney?.includes === true ? party.value.data.attorney.person || null : null,
);

// Карточка текущего пользователя: он подписывает за эту сторону
// (на странице документа ИИН скрыт частично — там метки нет)
const isMine = computed(() => {
  const iin = authUser.value?.iin;
  if (!iin || party.value.iin_masked) return false;

  const signerIin = attorneyPerson.value ? attorneyPerson.value.iin : party.value.iin;
  return signerIin === iin;
});

// «Медиатор» или «Сторона N»
const roleLabel = computed(() =>
  party.value.is_mediator === 1
    ? t("pages.documents.mediator.title")
    : t("pages.documents.party_num", { num: partyNumber.value }),
);

// Чья подпись ожидается: представителя, если сторона подписывает по доверенности.
// Медиатор подписывает последним — пока стороны не подписали, он не задерживает документ
const statusLabel = computed(() => {
  if (isSigned.value) {
    return attorneyPerson.value
      ? t("pages.documents.sign_card.signed_by_attorney")
      : t("pages.documents.sign.signed");
  }

  if (party.value.is_mediator === 1 && props.othersPending) {
    return t("pages.documents.sign_card.mediator_last");
  }

  return attorneyPerson.value
    ? t("pages.documents.sign_card.waiting_attorney")
    : t("pages.documents.sign.pending");
});

// «Подписано 12.03.2026 в 14:05» — на языке интерфейса, без секунд
const signedAt = computed(() => {
  const value = new Date(party.value.signed_at);
  const locale = localeProperties.value.code === "kk" ? "kk-KZ" : "ru-RU";

  return t("pages.documents.sign_card.signed_at", {
    date: value.toLocaleDateString(locale, { year: "numeric", month: "2-digit", day: "2-digit" }),
    time: value.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" }),
  });
});

const fullName = (p) =>
  [p?.last_name, p?.first_name, p?.given_name].filter(Boolean).join(" ") || "—";
</script>
