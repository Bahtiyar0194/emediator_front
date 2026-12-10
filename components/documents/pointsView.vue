<template>
  <!-- Пункты документа только для чтения: номер «1.2» и текст, как в PDF -->
  <ol class="points-view" :class="{ nested: Boolean(props.parentNum) }">
    <li v-for="row in rows" :key="row.key">
      <div class="points-view-row">
        <span class="points-view-num">{{ row.num }}.</span>
        <div class="points-view-content" v-html="row.html"></div>
      </div>
      <PointsView
        v-if="row.children.length"
        :points="row.children"
        :parentNum="row.num"
      />
    </li>
  </ol>
</template>

<script setup>
import { computed } from "vue";
import { sanitize } from "../../utils/sanitize";

defineOptions({ name: "PointsView" });

const props = defineProps({
  points: {
    type: Array,
    required: true,
  },
  // Номер родительского пункта («2.1») → пункты «2.1.1», «2.1.2»…
  // Строка, а не массив: строки сравниваются по значению, и вложенные уровни
  // не перерисовываются (и не очищают текст заново) при каждой перерисовке родителя
  parentNum: {
    type: String,
    default: "",
  },
});

// Номер и очищенный текст — один раз при изменении пунктов, а не при каждой перерисовке
const rows = computed(() =>
  props.points.map((point, index) => {
    const num = props.parentNum ? `${props.parentNum}.${index + 1}` : String(index + 1);

    return {
      key: point.point_id ?? num,
      num,
      html: sanitize(point.content || ""),
      children: point.children || [],
    };
  }),
);
</script>
