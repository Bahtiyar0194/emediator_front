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
      :class="{ 'locked-card': locked(agreement) }"
      :disabled="locked(agreement)"
      @click="open(agreement)"
    >
      <div class="flex justify-between items-start gap-3">
        <span class="min-w-0 flex flex-col items-start gap-1">
          <b class="break-words">
            {{ agreement.template_name || agreement.agreement_type_name }}
          </b>
          <span v-if="Number(agreement.needs_my_signature)" class="needs-sign-badge">
            <i class="ph ph-note-pencil" aria-hidden="true"></i>
            {{ $t("pages.documents.agreement.needs_my_signature") }}
          </span>
          <span v-if="locked(agreement)" class="locked-badge">
            <i class="ph ph-lock-simple" aria-hidden="true"></i>
            {{ $t("pages.documents.agreement.participants_only") }}
          </span>
        </span>
        <span
          class="text-xs text-inactive whitespace-nowrap pt-0.5"
          :title="dateTime(agreement.created_at)"
        >
          {{ day(agreement.created_at) }}
        </span>
      </div>

      <!-- Стороны — по ним соглашения и различают -->
      <div v-if="agreement.parties?.length" class="flex gap-x-2 items-center text-sm">
        <avatarStack :people="agreement.parties" />
        <span class="min-w-0 agreement-parties">{{ partiesText(agreement) }}</span>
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
      :tabindex="locked(agreement) ? -1 : 0"
      :class="{ 'row-locked': locked(agreement) }"
      @click="open(agreement)"
      @keydown.enter.prevent="open(agreement)"
      @keydown.space.prevent="open(agreement)"
    >
      <td>
        <div class="flex flex-col items-start gap-1">
          <b>{{ agreement.template_name || agreement.agreement_type_name }}</b>
          <span v-if="Number(agreement.needs_my_signature)" class="needs-sign-badge">
            <i class="ph ph-note-pencil" aria-hidden="true"></i>
            {{ $t("pages.documents.agreement.needs_my_signature") }}
          </span>
          <span v-if="locked(agreement)" class="locked-badge">
            <i class="ph ph-lock-simple" aria-hidden="true"></i>
            {{ $t("pages.documents.agreement.participants_only") }}
          </span>
        </div>
      </td>
      <!-- Стороны: стопка аватаров и короткие имена -->
      <td>
        <div v-if="agreement.parties?.length" class="flex gap-x-2 items-center">
          <avatarStack :people="agreement.parties" />
          <span class="agreement-parties max-w-[16rem]">{{ partiesText(agreement) }}</span>
        </div>
      </td>
      <!-- Ход подписания: сначала договор медиации, затем соглашение — одной колонкой -->
      <td>
        <!-- Всегда две строки «этап — статус»: одинаково в каждой строке таблицы,
             что бы ни было написано в бейджах -->
        <div class="signing-steps">
          <span class="signing-step-label">{{ $t("pages.documents.agreement.step_contract") }}</span>
          <span>
            <span
              v-if="agreement.contract_status_name"
              class="status-badge"
              :class="agreement.contract_status_color"
            >
              {{ agreement.contract_status_name }}
            </span>
          </span>
          <span class="signing-step-label">{{ $t("pages.documents.agreement.step_agreement") }}</span>
          <span>
            <span
              v-if="agreement.agreement_status_name"
              class="status-badge"
              :class="agreement.agreement_status_color"
            >
              {{ agreement.agreement_status_name }}
            </span>
          </span>
        </div>
      </td>
      <td :title="dateTime(agreement.created_at)">
        {{ day(agreement.created_at) }}
      </td>
    </tr>
  </template>
</template>

<script setup>
import avatarStack from "../ui/avatarStack.vue";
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

// Чужое соглашение в списке главного администратора: видно, но открыть может только участник
const locked = (agreement) => agreement.can_open === false;
const open = (agreement) => {
  if (!locked(agreement)) emit("open", agreement.uuid);
};

const { t, localeProperties } = useI18n();

// «Иванов И., ТОО «Ромашка»»; больше трёх — первые двое и «и ещё N»
const partiesText = (agreement) => {
  const names = (agreement.parties || []).map((party) => party.name);
  if (names.length <= 3) return names.join(", ");
  return `${names.slice(0, 2).join(", ")} ${t("pages.documents.tab.status.and_more", { count: names.length - 2 })}`;
};

const day = (value) => formatDay(value, localeProperties.value.code);
const dateTime = (value) => formatDateTime(value, localeProperties.value.code);

</script>
