<template>
  <li class="sign-card-item">
    <div class="sign-card" :class="isSigned ? 'signed' : 'pending'">
      <!-- Роль и статус подписи -->
      <div class="sign-card-head">
        <span class="sign-card-icon" aria-hidden="true">
          <i class="pi" :class="isSigned ? 'pi-check' : 'pi-clock'"></i>
        </span>
        <span class="sign-card-role">{{ roleLabel }}</span>
        <span class="sign-card-status">
          {{
            $t(
              isSigned
                ? "pages.documents.sign.signed"
                : "pages.documents.sign.pending",
            )
          }}
        </span>
      </div>

      <div class="sign-card-body">
        <!-- Сторона (при подписании по доверенности — доверитель) -->
        <p class="sign-card-name">{{ fullName(props.party) }}</p>
        <p class="sign-card-meta">
          <span>{{ $t("form.iin.title") }}</span>
          <b>{{ props.party.iin || "—" }}</b>
        </p>

        <!-- Представитель, который подписывает за сторону -->
        <div v-if="attorneyPerson" class="sign-card-attorney">
          <span class="sign-card-sublabel">
            <i class="pi pi-user-edit" aria-hidden="true"></i>
            {{
              $t("form.attorney.representative", {
                index: props.partyIndex + 1,
              })
            }}
          </span>
          <p class="sign-card-name">{{ fullName(attorneyPerson) }}</p>
          <p class="sign-card-meta">
            <span>{{ $t("form.iin.title") }}</span>
            <b>{{ attorneyPerson.iin || "—" }}</b>
          </p>
        </div>

        <p v-if="props.party.signed_at" class="sign-card-date">
          <i class="pi pi-calendar" aria-hidden="true"></i>
          <span>{{ $t("pages.documents.sign.at") }}:</span>
          <b>{{ new Date(props.party.signed_at).toLocaleString() }}</b>
        </p>
      </div>
    </div>
  </li>
</template>

<script setup>
import { computed } from "vue";

const { t } = useI18n();

const props = defineProps({
  party: {
    type: Object,
    required: true,
  },
  partyIndex: {
    type: Number,
    required: true,
  },
});

// В кабинете приходит sigex_sign_id, на странице документа — is_signed
const isSigned = computed(() => Boolean(props.party.sigex_sign_id || props.party.is_signed));

// «Медиатор» или «Сторона N»
const roleLabel = computed(() =>
  props.party.is_mediator === 1
    ? t("pages.documents.mediator.title")
    : t("pages.documents.party_num", { num: props.partyIndex + 1 }),
);

// Представитель — если сторона подписывает по доверенности
const attorneyPerson = computed(() =>
  props.party.data?.attorney?.includes === true
    ? props.party.data.attorney.person || null
    : null,
);

const fullName = (p) =>
  [p?.last_name, p?.first_name, p?.given_name].filter(Boolean).join(" ") || "—";
</script>
