<template>
  <!-- Весь текст документа в одном окне: пишут сами или вставляют из Word -->
  <div class="free-text-editor">
    <p class="field-hint mb-3">
      <i class="pi pi-info-circle" aria-hidden="true"></i>
      <span>{{ $t(`pages.documents.text_mode.hint.${doctype}`) }}</span>
    </p>

    <textEditorToolbar :editor="editor" />

    <div class="free-text free-text-paper" :class="{ 'free-text-error': invalid }" @click="focusEnd">
      <textEditor
        ref="editorRef"
        :node="node"
        document
        :label="$t(`pages.documents.text_mode.label.${doctype}`)"
      />
    </div>

    <!-- Очистить окно перед вставкой своего текста; вернуть — кнопкой «Отменить» на панели -->
    <div class="btn-wrap mt-3">
      <button v-if="!isEmpty" type="button" class="btn btn-light btn-sm" @click="replaceText('')">
        <i class="pi pi-eraser"></i>
        {{ $t("pages.documents.text_mode.clear") }}
      </button>
      <button v-else-if="typicalHtml" type="button" class="btn btn-outline-primary btn-sm" @click="replaceText(typicalHtml())">
        <i class="pi pi-file-import"></i>
        {{ $t("pages.documents.contract.insert_typical") }}
      </button>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from "vue";
import textEditor from "../ui/textEditor.vue";
import textEditorToolbar from "../ui/textEditorToolbar.vue";
import { hasText } from "../../utils/freeText";

const props = defineProps({
  // Единственный элемент свободного текста: { free: true, content }
  node: {
    type: Object,
    required: true,
  },
  // agreement | contract
  doctype: {
    type: String,
    required: true,
  },
  // Сервер не принял пустой текст
  invalid: {
    type: Boolean,
    default: false,
  },
  // Типовой текст документа: () => html; нет — кнопки вставки не будет
  typicalHtml: {
    type: Function,
    default: null,
  },
});

const editorRef = ref(null);
const editor = computed(() => editorRef.value?.editor || null);

const isEmpty = computed(() => !hasText([props.node]));

// Обычная правка редактора — её можно отменить
const replaceText = (html) => {
  editor.value?.chain().focus().setContent(html, { emitUpdate: true }).focus("start").run();
};

// Нажали на пустое место под текстом — курсор в конец
const focusEnd = (event) => {
  if (event.target === event.currentTarget) editor.value?.commands.focus("end");
};
</script>
