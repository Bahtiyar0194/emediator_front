<template>
  <!-- Шапка документа (стороны и медиатор), как она будет в PDF -->
  <div v-if="previewDocument" class="col-span-12">
    <details class="header-preview" :open="open">
      <summary>
        <i class="pi pi-eye text-corp" aria-hidden="true"></i>
        {{ $t(`pages.documents.${doctype}.header_preview`) }}
      </summary>
      <div class="header-preview-body" v-html="safeHtml"></div>
    </details>
  </div>
</template>

<script setup>
import { sanitize } from "../../utils/sanitize";

const props = defineProps({
  // Развернуть сразу: у документа с редактируемым текстом шапка — его начало
  open: {
    type: Boolean,
    default: false,
  },
  // agreement — шапка соглашения, contract — шапка договора медиации
  doctype: {
    type: String,
    default: "agreement",
    validator: (value) => ["agreement", "contract"].includes(value),
  },
});

const previewDocument = props.doctype === "contract"
  ? inject("contractPreviewDocument", ref(""))
  : inject("previewDocument", ref(""));

// Очищаем один раз при изменении шапки, а не при каждой перерисовке (sanitize-html тяжёлый)
const safeHtml = computed(() => sanitize(previewDocument.value || ""));
</script>
