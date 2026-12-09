<template>
  <!-- Оглавление: переход к разделу; свернуть / развернуть все -->
  <nav v-if="sections.length > 1" class="points-outline" :aria-label="$t('content')">
    <span class="points-outline-title">{{ $t("content") }}</span>
    <div class="points-outline-items">
      <button
        v-for="section in sections"
        :key="section.id"
        type="button"
        class="points-outline-item"
        :title="section.title"
        @click="goToSection(section.id)"
      >
        <b>{{ section.num }}.</b> {{ section.title }}
      </button>
    </div>
    <!-- Свернуть / развернуть все разделы — одна кнопка -->
    <div v-if="collapsibleIds.length" class="points-outline-actions">
      <button
        type="button"
        class="btn btn-light btn-sm"
        :aria-expanded="allCollapsed ? 'false' : 'true'"
        @click="allCollapsed ? expandAll() : collapseAll()"
      >
        <i class="pi" :class="allCollapsed ? 'pi-angle-double-down' : 'pi-angle-double-up'"></i>
        {{ $t(allCollapsed ? "pages.documents.point.expand_all" : "pages.documents.point.collapse_all") }}
      </button>
    </div>
  </nav>
</template>

<script setup>
import { computed, inject, nextTick } from "vue";

/**
 * Оглавление текста по разделам (пунктам верхнего уровня).
 * Отдельный компонент: заголовки разделов читает только он, и правка заголовка
 * перерисовывает оглавление, а не всю форму.
 *
 * Состояние сворачивания (pointCollapse) и элементы пунктов (itemRefs) передаёт форма.
 */
const props = defineProps({
  points: {
    type: Array,
    required: true,
  },
});

const pointCollapse = inject("pointCollapse");
const itemRefs = inject("itemRefs");
const collapsed = pointCollapse.collapsed;

const plainText = (html) =>
  String(html || "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();

const sections = computed(() =>
  props.points.map((point, index) => ({
    id: point.point_id,
    num: index + 1,
    title: plainText(point.content) || "…",
  })),
);

// Разделы с подпунктами — их можно свернуть
const collapsibleIds = computed(() =>
  props.points.filter((point) => point.children?.length).map((point) => point.point_id),
);

const allCollapsed = computed(
  () => collapsibleIds.value.length > 0 && collapsibleIds.value.every((id) => collapsed.value.has(id)),
);

const collapseAll = () => {
  collapsed.value = new Set(collapsibleIds.value);
};

const expandAll = () => {
  collapsed.value = new Set();
};

const goToSection = async (id) => {
  if (collapsed.value.has(id)) {
    pointCollapse.toggle(id);
    await nextTick();
  }

  itemRefs.value[id]?.scrollIntoView({ behavior: "smooth", block: "start" });
};
</script>
