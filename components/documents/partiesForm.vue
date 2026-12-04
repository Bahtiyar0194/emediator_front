<template>
  <div class="custom-grid">
    <!-- Ни одна сторона не отмечена для договора — сообщаем сразу, над сторонами -->
    <div v-if="errors['contract.includes']" class="col-span-12">
      <alert :className="'danger'">
        <p class="mb-0" role="alert">
          <i class="pi pi-exclamation-circle mr-1" aria-hidden="true"></i>
          {{ errors['contract.includes'][0] }}
        </p>
      </alert>
    </div>

    <div
      class="col-span-12"
      v-for="(party, partyIndex) in docData.agreement_parties"
      :key="partyKey(party)"
    >
      <partyForm
        :partyIndex="partyIndex"
        :highlightOnMount="listMounted"
        :errors="errors"
        :locations="locations"
        :legalForms="legalForms"
        :posts="posts"
        :attorneyTypes="attorneyTypes"
        :subjectTypes="subjectTypes"
        :docData="docData"
        :getUserById="getUserById"
      />
    </div>

  </div>
</template>

<script setup>
import partyForm from "./partyForm.vue";
import alert from "../ui/alert.vue";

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

// Подсвечиваем только стороны, добавленные после открытия формы,
// а не все при каждом открытии
const listMounted = ref(false);

onMounted(() => {
  listMounted.value = true;
});
</script>
