<template>
  <div class="custom-grid">
    <!-- Неверное число сторон (меньше двух или больше предела) -->
    <div v-if="errors['agreement_parties']" class="col-span-12">
      <alert :className="'danger'">
        <p class="mb-0" role="alert">
          <i class="pi pi-exclamation-circle mr-1" aria-hidden="true"></i>
          {{ errors['agreement_parties'][0] }}
        </p>
      </alert>
    </div>

    <!-- Ни одна сторона не отмечена для договора — сообщаем сразу, над сторонами -->
    <div v-if="errors['contract.includes']" class="col-span-12">
      <alert :className="'danger'">
        <p class="mb-0" role="alert">
          <i class="pi pi-exclamation-circle mr-1" aria-hidden="true"></i>
          {{ errors['contract.includes'][0] }}
        </p>
      </alert>
    </div>

    <!-- Свернуть / развернуть все стороны — одна кнопка -->
    <div v-if="docData.agreement_parties.length > 1" class="col-span-12 flex justify-end">
      <button
        type="button"
        class="btn btn-light btn-sm"
        :aria-expanded="allCollapsed ? 'false' : 'true'"
        @click="setAllCollapsed(!allCollapsed)"
      >
        <i :class="allCollapsed ? 'pi pi-angle-double-down' : 'pi pi-angle-double-up'"></i>
        {{ $t(allCollapsed ? "pages.documents.party_card.expand_all" : "pages.documents.party_card.collapse_all") }}
      </button>
    </div>

    <TransitionGroup name="party" tag="div" class="col-span-12 parties-list">
      <partyForm
        v-for="(party, partyIndex) in docData.agreement_parties"
        :key="partyKey(party)"
        :partyIndex="partyIndex"
        :errors="errors"
        :locations="locations"
        :legalForms="legalForms"
        :posts="posts"
        :attorneyTypes="attorneyTypes"
        :subjectTypes="subjectTypes"
        :docData="docData"
        :getUserById="getUserById"
      />
    </TransitionGroup>

    <!-- Добавление стороны — в конце списка; доступно пользователям с несколькими ролями -->
    <div v-if="unref(canAddParty)" class="col-span-12">
      <button
        v-if="docData.agreement_parties.length < MAX_PARTIES"
        type="button"
        class="party-add"
        @click="addParty()"
      >
        <span class="party-add-title">
          <i class="pi pi-user-plus" aria-hidden="true"></i>
          {{ $t("pages.documents.add_party") }}
        </span>
        <span class="party-add-hint">
          {{ $t("pages.documents.party_card.add_hint", { count: docData.agreement_parties.length, max: MAX_PARTIES }) }}
        </span>
      </button>

      <p v-else class="field-hint">
        <i class="pi pi-info-circle" aria-hidden="true"></i>
        {{ $t("pages.documents.party_card.limit_reached", { max: MAX_PARTIES }) }}
      </p>
    </div>

    <!-- Пояснения — внизу, перед переходом к следующему шагу -->
    <div class="col-span-12 hint-cards">
      <div class="hint-card">
        <span class="hint-card-icon" aria-hidden="true">
          <i class="pi pi-sort-alt"></i>
        </span>
        <p class="hint-card-text">{{ $t("pages.documents.party_card.order_hint") }}</p>
      </div>
      <!-- Что значит галочка «Участвует в договоре медиации» в шапке каждой стороны -->
      <div class="hint-card">
        <span class="hint-card-icon" aria-hidden="true">
          <i class="pi pi-file-edit"></i>
        </span>
        <p :id="contractHintId" class="hint-card-text">{{ $t("pages.documents.party_card.contract_hint") }}</p>
      </div>
    </div>
  </div>
</template>

<script setup>
import partyForm from "./partyForm.vue";
import alert from "../ui/alert.vue";
import { computed, provide, ref, toRefs, unref, watch, onMounted } from "vue";
import { MAX_PARTIES } from "../../utils/partyFormData";
import { uniqueId } from "../../utils/uniqueId";

const props = defineProps({
  errors: {
    type: Object,
    required: true,
  },

  locations: {
    type: Object,
    required: true,
  },

  legalForms: {
    type: Object,
    required: true,
  },

  posts: {
    type: Object,
    required: true,
  },

  attorneyTypes: {
    type: Object,
    required: true,
  },

  subjectTypes: {
    type: Object,
    required: true,
  },

  docData: {
    type: Object,
    required: true,
  },

  getUserById: {
    type: Function,
    required: true,
  },

  // Можно ли добавлять стороны (зависит от ролей пользователя)
  canAddParty: {
    type: [Boolean, Object],
    default: false,
  },

  addParty: {
    type: Function,
    default: () => {},
  },
});

const {
  errors,
  locations,
  legalForms,
  posts,
  attorneyTypes,
  subjectTypes,
  docData,
} = toRefs(props);

// Постоянный ключ стороны (а не её номер): при удалении стороны из середины
// остальные формы не переиспользуются под чужие данные.
// Ключ привязан к объекту стороны и не уходит на сервер.
const partyKeys = new WeakMap();
let nextPartyKey = 1;

const partyKey = (party) => {
  if (!partyKeys.has(party)) {
    partyKeys.set(party, nextPartyKey++);
  }

  return partyKeys.get(party);
};

// Отметили сторону для договора — ошибка «Включите хотя бы одну из сторон» больше не актуальна
watch(
  () => docData.value.agreement_parties.some((party) => party.data?.contract?.includes === true),
  (included) => {
    if (included && errors.value?.["contract.includes"]) {
      delete errors.value["contract.includes"];
    }
  },
);

// Пояснение к галочке «Участвует в договоре медиации» — его читает экранный диктор у каждой галочки
const contractHintId = uniqueId("contract-hint");
provide("contractHintId", contractHintId);

/* ---------- Сворачивание сторон ---------- */

// Свёрнутые стороны — по постоянному ключу, чтобы состояние ехало вместе со стороной при перестановке
const collapsedKeys = ref(new Set());

const isFilled = (party) => Boolean(party?.iin && party?.last_name);

// При открытии формы заполненные стороны (редактирование) показываем свёрнутыми — видна сводка
collapsedKeys.value = new Set(
  docData.value.agreement_parties.filter(isFilled).map((party) => partyKey(party)),
);

const setCollapsed = (party, value) => {
  const next = new Set(collapsedKeys.value);
  value ? next.add(partyKey(party)) : next.delete(partyKey(party));
  collapsedKeys.value = next;
};

// Все стороны свёрнуты — кнопка предлагает развернуть, иначе свернуть
const allCollapsed = computed(
  () =>
    docData.value.agreement_parties.length > 0 &&
    docData.value.agreement_parties.every((party) => collapsedKeys.value.has(partyKey(party))),
);

const setAllCollapsed = (value) => {
  collapsedKeys.value = value
    ? new Set(docData.value.agreement_parties.map((party) => partyKey(party)))
    : new Set();
};

provide("partyCollapse", {
  isCollapsed: (party) => collapsedKeys.value.has(partyKey(party)),
  set: setCollapsed,
});

/* ---------- Порядок сторон ---------- */

// Ошибки сервера привязаны к номеру стороны — при перестановке переносим их вместе со стороной
const swapErrors = (from, to) => {
  const list = errors.value;
  if (!list) return;

  const prefixFrom = `agreement_parties.${from}.`;
  const prefixTo = `agreement_parties.${to}.`;
  const moved = {};

  for (const errorKey of Object.keys(list)) {
    if (errorKey.startsWith(prefixFrom)) {
      moved[prefixTo + errorKey.slice(prefixFrom.length)] = list[errorKey];
      delete list[errorKey];
    } else if (errorKey.startsWith(prefixTo)) {
      moved[prefixFrom + errorKey.slice(prefixTo.length)] = list[errorKey];
      delete list[errorKey];
    }
  }

  Object.assign(list, moved);
};

// Поменять сторону местами с соседней (direction: -1 — выше, 1 — ниже)
const moveParty = (party, direction) => {
  const parties = docData.value.agreement_parties;
  const from = parties.indexOf(party);
  const to = from + direction;

  if (from === -1 || to < 0 || to >= parties.length) return false;

  [parties[from], parties[to]] = [parties[to], parties[from]];
  swapErrors(from, to);

  return true;
};

provide("moveParty", moveParty);

// Подсвечиваем только стороны, добавленные после открытия формы, а не все при каждом
// открытии. Обычная переменная, не ref: её смена после монтирования не должна
// перерисовывать все карточки — каждая читает флаг один раз при создании
let listMounted = false;
provide("partyListMounted", () => listMounted);

onMounted(() => {
  listMounted = true;
});
</script>
