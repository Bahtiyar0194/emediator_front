<template>
  <!--
    Строки списка соглашений: карточки (телефон) или строки таблицы (планшет, компьютер).
    Отдельный компонент: перерисовывается только при изменении списка, а не при каждом
    открытии окна, лоадере или шаге мастера на странице.
  -->
  <template v-if="layout === 'cards'">
    <template v-if="pending">
      <agreementCardSkeleton v-for="n in skeletonRows" :key="n" />
    </template>
    <button
      v-else
      v-for="agreement in items"
      :key="agreement.uuid"
      type="button"
      class="card p-4 text-left w-full flex flex-col gap-3"
      @click="emit('open', agreement.uuid)"
    >
      <div class="flex justify-between items-start gap-3">
        <span class="min-w-0 flex flex-col items-start gap-1">
          <b class="break-words">
            {{ agreement.template_name || agreement.agreement_type_name }}
          </b>
          <span v-if="Number(agreement.needs_my_signature)" class="needs-sign-badge">
            <i class="pi pi-pen-to-square" aria-hidden="true"></i>
            {{ $t("pages.documents.agreement.needs_my_signature") }}
          </span>
        </span>
        <span
          class="text-xs text-inactive whitespace-nowrap pt-0.5"
          :title="dateTime(agreement.created_at)"
        >
          {{ day(agreement.created_at) }}
        </span>
      </div>

      <div class="flex gap-x-2 items-center text-sm">
        <userAvatar :padding="0.5" :className="'w-6 h-6'" :user="initiator(agreement)" />
        <span class="min-w-0 truncate">
          {{ agreement.initiator_last_name }}
          {{ agreement.initiator_first_name }}
        </span>
      </div>

      <div class="grid grid-cols-2 gap-3 text-sm">
        <div class="min-w-0">
          <div class="text-xs text-inactive mb-1">
            {{ $t("pages.documents.contract.status") }}
          </div>
          <span
            v-if="agreement.contract_status_name"
            class="status-badge"
            :class="agreement.contract_status_color"
          >
            {{ agreement.contract_status_name }}
          </span>
        </div>
        <div class="min-w-0">
          <div class="text-xs text-inactive mb-1">
            {{ $t("pages.documents.agreement.status") }}
          </div>
          <span
            v-if="agreement.agreement_status_name"
            class="status-badge"
            :class="agreement.agreement_status_color"
          >
            {{ agreement.agreement_status_name }}
          </span>
        </div>
      </div>
    </button>
  </template>

  <template v-else>
    <template v-if="pending">
      <agreementRowSkeleton v-for="n in skeletonRows" :key="n" />
    </template>
    <tr
      v-else
      v-for="agreement in items"
      :key="agreement.uuid"
      tabindex="0"
      @click="emit('open', agreement.uuid)"
      @keydown.enter.prevent="emit('open', agreement.uuid)"
      @keydown.space.prevent="emit('open', agreement.uuid)"
    >
      <td>
        <div class="flex flex-col items-start gap-1">
          <b>{{ agreement.template_name || agreement.agreement_type_name }}</b>
          <span v-if="Number(agreement.needs_my_signature)" class="needs-sign-badge">
            <i class="pi pi-pen-to-square" aria-hidden="true"></i>
            {{ $t("pages.documents.agreement.needs_my_signature") }}
          </span>
        </div>
      </td>
      <td>
        <div class="flex gap-x-2 items-center">
          <userAvatar :padding="0.5" :className="'w-6 h-6'" :user="initiator(agreement)" />
          {{ agreement.initiator_last_name }}
          {{ agreement.initiator_first_name }}
        </div>
      </td>
      <td>
        <span
          v-if="agreement.contract_status_name"
          class="status-badge"
          :class="agreement.contract_status_color"
        >
          {{ agreement.contract_status_name }}
        </span>
      </td>
      <td>
        <span
          v-if="agreement.agreement_status_name"
          class="status-badge"
          :class="agreement.agreement_status_color"
        >
          {{ agreement.agreement_status_name }}
        </span>
      </td>
      <td :title="dateTime(agreement.created_at)">
        {{ day(agreement.created_at) }}
      </td>
    </tr>
  </template>
</template>

<script setup>
import userAvatar from "../ui/userAvatar.vue";
import agreementRowSkeleton from "./agreementRowSkeleton.vue";
import agreementCardSkeleton from "./agreementCardSkeleton.vue";
import { formatDay, formatDateTime } from "../../utils/formatDate";

defineProps({
  items: {
    type: Array,
    default: () => [],
  },
  // cards — карточки для телефона, table — строки таблицы
  layout: {
    type: String,
    default: "cards",
    validator: (value) => ["cards", "table"].includes(value),
  },
  pending: {
    type: Boolean,
    default: false,
  },
  skeletonRows: {
    type: Number,
    default: 3,
  },
});

const emit = defineEmits(["open"]);

const { localeProperties } = useI18n();

const day = (value) => formatDay(value, localeProperties.value.code);
const dateTime = (value) => formatDateTime(value, localeProperties.value.code);

// Объект для аватара — из полей строки списка
const initiator = (agreement) => ({
  last_name: agreement.initiator_last_name,
  first_name: agreement.initiator_first_name,
  avatar: agreement.initiator_avatar,
});
</script>
