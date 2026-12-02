<template>
  <!-- Пункты документа только для чтения: номер «1.2» и текст, как в PDF -->
  <ol class="points-view" :class="{ nested: props.prefix.length > 0 }">
    <li v-for="(point, index) in props.points" :key="point.point_id ?? index">
      <div class="points-view-row">
        <span class="points-view-num">{{ [...props.prefix, index + 1].join(".") }}.</span>
        <div class="points-view-content" v-html="sanitize(point.content || '')"></div>
      </div>
      <PointsView
        v-if="point.children?.length"
        :points="point.children"
        :prefix="[...props.prefix, index + 1]"
      />
    </li>
  </ol>
</template>

<script setup>
import { sanitize } from "../../utils/sanitize";

defineOptions({ name: "PointsView" });

const props = defineProps({
  points: {
    type: Array,
    required: true,
  },
  // Номер родительского пункта: [2, 1] → пункты «2.1.1», «2.1.2»…
  prefix: {
    type: Array,
    default: () => [],
  },
});
</script>
