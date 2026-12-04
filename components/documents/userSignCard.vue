<template>
  <li class="sign-card-item">
    <div class="sign-card" :class="[isSigned ? 'signed' : 'pending', { mine: isMine }]">
      <!-- Роль и статус подписи -->
      <div class="sign-card-head">
        <span class="sign-card-icon" aria-hidden="true">
          <i class="pi" :class="isSigned ? 'pi-check' : 'pi-clock'"></i>
        </span>
        <span class="sign-card-role">{{ roleLabel }}</span>
        <span v-if="isMine" class="sign-card-me">{{ $t("pages.documents.sign_card.you") }}</span>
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
            <i class="pi pi-user" aria-hidden="true"></i>
            {{ $t("pages.documents.sign_card.head") }}
          </span>
        </template>

        <!-- Сторона (при подписании по доверенности — доверитель) -->
        <p class="sign-card-name" :class="{ 'sign-card-name-sm': isLegal }">{{ fullName(party) }}</p>
        <p class="sign-card-meta">
          <span>{{ $t("form.iin.title") }}</span>
          <b>{{ party.iin || "—" }}</b>
        </p>

        <!-- Представитель, который подписывает за сторону -->
        <div v-if="attorneyPerson" class="sign-card-attorney" :class="{ signer: isSigned }">
          <span class="sign-card-sublabel">
            <i class="pi pi-user-edit" aria-hidden="true"></i>
            {{ $t("form.attorney.representative", { index: partyNumber }) }}
          </span>
          <p class="sign-card-name">{{ fullName(attorneyPerson) }}</p>
          <p class="sign-card-meta">
            <span>{{ $t("form.iin.title") }}</span>
            <b>{{ attorneyPerson.iin || "—" }}</b>
          </p>
        </div>

        <p v-if="party.signed_at" class="sign-card-date">
          <i class="pi pi-calendar" aria-hidden="true"></i>
          <span>{{ $t("pages.documents.sign.at") }}:</span>
          <b>{{ signedAt }}</b>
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

// За сторону через представителя подписывает он — так и пишем
const statusLabel = computed(() => {
  if (!isSigned.value) return t("pages.documents.sign.pending");

  return attorneyPerson.value
    ? t("pages.documents.sign_card.signed_by_attorney")
    : t("pages.documents.sign.signed");
});

// Дата подписи — на языке интерфейса, без секунд
const signedAt = computed(() =>
  new Date(party.value.signed_at).toLocaleString(
    localeProperties.value.code === "kk" ? "kk-KZ" : "ru-RU",
    { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" },
  ),
);

const fullName = (p) =>
  [p?.last_name, p?.first_name, p?.given_name].filter(Boolean).join(" ") || "—";
</script>
