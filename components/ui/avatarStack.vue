<template>
  <!-- Стопка аватаров: частично перекрывают друг друга, лишние — кружком «+N».
       Имена рядом выводит родитель, поэтому для экранного диктора стопка скрыта -->
  <span class="avatar-stack" aria-hidden="true">
    <span
      v-for="(person, index) in shown"
      :key="index"
      class="avatar-stack-item"
      :title="person.name"
    >
      <!-- Одна буква: соседний кружок закрывает край, вторая уходила под него -->
      <userAvatar :padding="0" :className="sizeClass" :user="avatarUser(person)" single-initial />
    </span>
    <span v-if="hiddenCount > 0" class="avatar-stack-item avatar-stack-more" :class="sizeClass" :title="hiddenNames">
      +{{ hiddenCount }}
    </span>
  </span>
</template>

<script setup>
import { computed } from "vue";
import userAvatar from "./userAvatar.vue";

const props = defineProps({
  // [{ name, last_name, first_name, avatar, is_legal }]
  people: {
    type: Array,
    default: () => [],
  },
  // Сколько аватаров показать; остальные — «+N»
  max: {
    type: Number,
    default: 3,
  },
  sizeClass: {
    type: String,
    default: "w-6 h-6 text-[9px]",
  },
});

// Ровно max — показываем всех, без «+1» вместо последнего
const shown = computed(() =>
  props.people.length <= props.max ? props.people : props.people.slice(0, props.max - 1),
);

const hiddenCount = computed(() => props.people.length - shown.value.length);

const hiddenNames = computed(() =>
  props.people.slice(shown.value.length).map((person) => person.name).join(", "),
);

// У организации инициал — по названию в кавычках («Ромашка» → «Р»), а не по форме («ТОО»)
const companyCore = (name) => {
  const quoted = String(name || "").match(/[«"“]([^»"”]+)[»"”]/);
  return (quoted ? quoted[1] : String(name || "")).trim();
};

const avatarUser = (person) =>
  person.is_legal
    ? { last_name: companyCore(person.name), first_name: "", avatar: null }
    : { last_name: person.last_name, first_name: person.first_name, avatar: person.avatar };
</script>
