<template>
  <!-- Пункт только что удалён — его можно вернуть (вместе с подпунктами и текстом) -->
  <div v-if="visible" class="undo-bar mb-3" role="status">
    <i class="ph ph-trash text-inactive" aria-hidden="true"></i>
    <span class="undo-bar-text">
      {{ $t("pages.documents.point.removed", { num: lastRemoved.label }) }}
    </span>
    <button type="button" class="btn btn-sm btn-outline-primary" @click="restore">
      <i class="ph ph-arrow-counter-clockwise"></i>
      {{ $t("pages.documents.contract.undo") }}
    </button>
    <button
      type="button"
      class="btn btn-sm btn-light"
      :aria-label="$t('pages.documents.contract.dismiss')"
      :title="$t('pages.documents.contract.dismiss')"
      @click="dismissRemoved"
    >
      <i class="ph ph-x"></i>
    </button>
  </div>
</template>

<script setup>
import { computed, inject, nextTick } from "vue";
import { usePointEditor } from "../../composables/usePointEditor";

// Своя форма (договор или соглашение): itemRefs у каждой формы свой
const itemRefs = inject("itemRefs");
const { lastRemoved, undoRemove, dismissRemoved } = usePointEditor();

const visible = computed(() => lastRemoved.value && lastRemoved.value.owner === itemRefs);

const restore = async () => {
  const item = undoRemove();
  if (!item) return;

  await nextTick();
  itemRefs.value[item.point_id]?.scrollIntoView({ behavior: "smooth", block: "center" });
};
</script>
