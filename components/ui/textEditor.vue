<template>
  <client-only>
    <div class="col-span-12">
      <!-- Редактор создаётся только для пункта, по которому кликнули: в договоре до сотни
           пунктов, и сотня редакторов сразу подвешивает старые телефоны -->
      <div ref="host"></div>

      <!-- До первого клика — тот же текст без редактора. Разметка и классы как у редактора,
           поэтому при переключении ничего не сдвигается -->
      <div v-if="!editor">
        <div
          ref="preview"
          class="ProseMirror point-preview"
          role="textbox"
          aria-multiline="true"
          tabindex="0"
          @pointerdown="rememberPointer"
          @focus="activate"
          v-html="previewHtml"
        ></div>
      </div>
    </div>
  </client-only>
</template>

<script setup>
import { computed, inject, onBeforeUnmount, ref, shallowRef, watch } from "vue";
import { Editor } from "@tiptap/vue-3";
import StarterKit from "@tiptap/starter-kit";
import TextAlign from "@tiptap/extension-text-align";
import Underline from "@tiptap/extension-underline";
import { Table } from "@tiptap/extension-table";
import { TableRow } from "@tiptap/extension-table-row";
import { TableCell } from "@tiptap/extension-table-cell";
import { TableHeader } from "@tiptap/extension-table-header";
// Размер шрифта: в сохранённых пунктах он мог остаться (сервер его разрешает) — без
// расширения он пропал бы при первой правке
import { FontSize } from "../../utils/fontSize";
import { sanitize } from "../../utils/sanitize";

// Пункт договора: редактор сам читает и пишет node.content. Если бы родитель передавал
// текст строкой, он перерисовывался бы на каждую букву вместе со всеми подпунктами
const props = defineProps({
  node: {
    type: Object,
    required: true,
  },
});

// Общая панель форматирования работает с редактором, в котором курсор
const editorContext = inject("activeEditorContext", null);

const editor = shallowRef(null);
const host = ref(null);
const preview = ref(null);

// Пустой абзац без редактора схлопнулся бы в ноль — как ProseMirror, держим строку
const previewHtml = computed(() => sanitize(props.node.content || "") || "<p></p>");

// Последний HTML, записанный в пункт: при вводе не сериализуем документ второй раз
let lastHtml = props.node.content || "";

// Куда нажали на текст — туда же ставим курсор в созданном редакторе
let pointer = null;
const rememberPointer = (event) => {
  pointer = { left: event.clientX, top: event.clientY };
};

const transformPastedHTML = (html) => {
  const doc = new DOMParser().parseFromString(html, "text/html");

  // Убираем шрифты, размеры, цвета и служебные атрибуты Word
  doc.querySelectorAll("*").forEach((el) => {
    el.removeAttribute("style");
    el.removeAttribute("class");
    el.removeAttribute("lang");
  });

  return doc.body.innerHTML;
};

const createEditor = (element) =>
  new Editor({
    element,
    content: props.node.content || "",
    extensions: [
      StarterKit,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Underline,
      FontSize,
      Table.configure({
        // Ширину колонок тянут мышкой; на сенсорном экране плагин только мешает и тратит ресурсы
        resizable: window.matchMedia?.("(pointer: fine)").matches ?? true,
      }),
      TableRow,
      TableHeader,
      TableCell,
    ],
    editorProps: { transformPastedHTML },
    onUpdate: ({ editor: instance }) => {
      lastHtml = instance.getHTML();
      props.node.content = lastHtml;
    },
    // Фокус в этом пункте — общая панель работает с ним
    onFocus: ({ editor: instance }) => {
      editorContext?.setActiveEditor(instance);
    },
  });

// Всё синхронно, в обработчике касания: иначе iOS не откроет клавиатуру
const activate = () => {
  if (editor.value || !host.value) return;

  const previewTop = preview.value?.getBoundingClientRect().top ?? 0;

  // Редактор встаёт прямо над текстом-заменителем; заменитель Vue уберёт при обновлении,
  // браузер между этим ничего не рисует
  const instance = createEditor(host.value);
  editor.value = instance;

  // Точка касания относительно заменителя → та же точка в редакторе
  let pos = null;
  if (pointer) {
    const shift = host.value.getBoundingClientRect().top - previewTop;
    pos = instance.view.posAtCoords({ left: pointer.left, top: pointer.top + shift })?.pos ?? null;
  }
  pointer = null;

  instance.commands.focus(pos ?? "end");
};

// Текст сменили снаружи (шаблон, язык, «Вернуть») или карточке достался другой пункт —
// обновляем созданный редактор
watch(
  () => props.node.content,
  (val) => {
    const html = val || "";
    if (html === lastHtml) return;

    lastHtml = html;
    // emitUpdate: false — иначе onUpdate отправит этот же текст обратно;
    // addToHistory: false — Ctrl+Z в пункте не должен возвращать текст прежнего шаблона
    editor.value
      ?.chain()
      .setMeta("addToHistory", false)
      .setContent(html, { emitUpdate: false })
      .run();
  },
);

onBeforeUnmount(() => {
  // Уничтожается активный редактор — очищаем панель
  if (editorContext && editor.value && editorContext.activeEditor.value === editor.value) {
    editorContext.setActiveEditor(null);
  }

  editor.value?.destroy();
});
</script>
