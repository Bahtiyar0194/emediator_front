<template>
  <!-- Шапка карточки стороны: номер, краткая сводка, участие в договоре, порядок, удаление.
       Отдельный компонент: сводка следит за ФИО и ИИН, и при вводе перерисовывается
       только шапка, а не вся форма стороны -->
  <div class="party-card-head">
    <button
      type="button"
      class="party-card-toggle"
      :aria-expanded="collapsed ? 'false' : 'true'"
      :aria-controls="bodyId"
      :title="$t(collapsed ? 'pages.documents.party_card.expand' : 'pages.documents.party_card.collapse')"
      @click="emit('toggle')"
    >
      <i
        class="ph ph-caret-down party-card-chevron"
        :class="{ collapsed: collapsed }"
        aria-hidden="true"
      ></i>
      <span class="party-card-title">
        {{ $t("pages.documents.party") }} {{ partyIndex + 1 }}
      </span>
      <span class="party-card-summary">{{ summary }}</span>
      <span v-if="hasErrors" class="party-card-error">
        <i class="ph ph-warning-circle" aria-hidden="true"></i>
        {{ $t("pages.documents.party_card.has_errors") }}
      </span>
    </button>

    <div class="party-card-actions">
      <!-- Участие в договоре медиации — на виду, а не в конце формы: плашка-переключатель,
           включённая заметно выделена цветом, выключенная — пунктиром -->
      <label
        class="party-contract"
        :class="{ on: included, locked: contractLocked }"
        :title="contractLocked ? $t('pages.documents.contract.locked.short') : null"
      >
        <input
          type="checkbox"
          class="party-contract-input"
          :disabled="contractLocked"
          :aria-describedby="contractHintId"
          v-model="party.data.contract.includes"
        />
        <i class="ph" :class="included ? 'ph-check-circle' : 'ph-circle'" aria-hidden="true"></i>
        <span>{{ $t("pages.documents.contract.includes") }}</span>
        <i v-if="contractLocked" class="ph ph-lock-simple party-contract-lock" aria-hidden="true"></i>
      </label>

      <!-- Порядок сторон: от него зависят роли в тексте соглашения (Сторона-1, Сторона-2…) -->
      <div v-if="moveParty && partiesCount > 1" class="party-card-order">
        <button
          ref="moveUpButton"
          type="button"
          class="btn btn-light btn-sm btn-square"
          :disabled="partyIndex === 0 || removing"
          :aria-label="$t('pages.documents.party_card.move_up', { num: partyIndex + 1 })"
          :title="$t('pages.documents.party_card.move_up', { num: partyIndex + 1 })"
          @click="move(-1)"
        >
          <i class="ph ph-arrow-up"></i>
        </button>
        <button
          ref="moveDownButton"
          type="button"
          class="btn btn-light btn-sm btn-square"
          :disabled="partyIndex === partiesCount - 1 || removing"
          :aria-label="$t('pages.documents.party_card.move_down', { num: partyIndex + 1 })"
          :title="$t('pages.documents.party_card.move_down', { num: partyIndex + 1 })"
          @click="move(1)"
        >
          <i class="ph ph-arrow-down"></i>
        </button>
      </div>

      <button
        v-if="partiesCount > 2"
        type="button"
        class="btn btn-outline-danger btn-sm"
        :disabled="removing"
        @click="emit('delete')"
      >
        <i class="ph ph-trash"></i>
        {{ $t("delete") }}
      </button>
    </div>
  </div>
</template>

<script setup>
import { computed, inject, nextTick, ref } from "vue";

const props = defineProps({
  // Сам объект стороны (не меняется у карточки)
  party: {
    type: Object,
    required: true,
  },
  partyIndex: {
    type: Number,
    required: true,
  },
  partiesCount: {
    type: Number,
    required: true,
  },
  collapsed: {
    type: Boolean,
    default: false,
  },
  hasErrors: {
    type: Boolean,
    default: false,
  },
  removing: {
    type: Boolean,
    default: false,
  },
  // id тела карточки (aria-controls)
  bodyId: {
    type: String,
    required: true,
  },
});

const emit = defineEmits(["toggle", "delete"]);

const { t } = useI18n();

// Договор уже подписан — состав его сторон не меняется
const contractLocked = inject("contractLocked", ref(false));

// Пояснение к галочке участия в договоре (выводит список сторон)
const contractHintId = inject("contractHintId", null);

// «Иванов Иван · ИИН 900101300123»; у юрлица — название организации
const summary = computed(() => {
  const p = props.party;
  const name = p?.data?.is_legal === true && p?.data?.company_name
    ? p.data.company_name
    : [p?.last_name, p?.first_name].filter(Boolean).join(" ");
  const parts = [name, p?.iin ? `${t("form.iin.title")} ${p.iin}` : ""].filter(Boolean);

  return parts.length ? parts.join(" · ") : t("pages.documents.party_card.not_filled");
});

// Сторона участвует в договоре медиации
const included = computed(() => props.party?.data?.contract?.includes === true);

/* ---------- Порядок сторон ---------- */

const moveParty = inject("moveParty", null);
const moveUpButton = ref(null);
const moveDownButton = ref(null);

// После перестановки фокус остаётся на той же кнопке (или на соседней, если эта стала недоступна),
// чтобы с клавиатуры можно было двигать сторону дальше
const move = async (direction) => {
  if (!moveParty?.(props.party, direction)) return;

  await nextTick();

  const same = direction < 0 ? moveUpButton.value : moveDownButton.value;
  const other = direction < 0 ? moveDownButton.value : moveUpButton.value;

  (same && !same.disabled ? same : other)?.focus();
};
</script>
