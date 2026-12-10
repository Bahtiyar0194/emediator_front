<template>
  <!-- Подписанты документа: сколько подписали и карточка каждого -->
  <div>
    <h3 class="text-inactive text-base font-normal mb-3">
      {{ $t("pages.documents.tab.signed_count", { signed: signedCount, total: parties.length }) }}
    </h3>
    <ul class="sign-card-list">
      <userSignCard
        v-for="(party, partyIndex) in parties"
        :key="partyIndex"
        :party="party"
        :partyIndex="partyIndex"
        :number="partyNumbers[partyIndex]"
        :othersPending="othersPending"
      />
    </ul>
  </div>
</template>

<script setup>
import { computed } from "vue";
import userSignCard from "./userSignCard.vue";

const props = defineProps({
  parties: {
    type: Array,
    required: true,
  },
  // «Сторона N» без учёта медиатора — как в тексте документа
  partyNumbers: {
    type: Array,
    required: true,
  },
});

const signedCount = computed(() => props.parties.filter((party) => Boolean(party.sigex_sign_id)).length);

// Кто-то из сторон (не медиатор) ещё не подписал — медиатор подпишет после них
const othersPending = computed(() =>
  props.parties.some((party) => party.is_mediator !== 1 && !party.sigex_sign_id),
);
</script>
