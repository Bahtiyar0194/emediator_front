<template>
  <!-- Одна панель на все пункты: работает с пунктом, в котором стоит курсор.
       Пока курсора нет ни в одном пункте, панель скрыта, но место под неё занято —
       при первом клике текст не сдвигается -->
  <stickyBox :offsetTop="20">
    <div
      class="editor-toolbar"
      :class="{ 'editor-toolbar-idle': !editor }"
      role="toolbar"
      :aria-label="$t('text.editor')"
      :aria-hidden="editor ? null : 'true'"
      :inert="editor ? null : true"
    >
      <!-- Отменить / повторить -->
      <button
        v-for="item in historyButtons"
        :key="item.key"
        type="button"
        class="btn btn-square btn-sm btn-light"
        :disabled="!item.enabled"
        :title="item.label"
        :aria-label="item.label"
        @click="item.run"
      >
        <i :class="item.icon"></i>
      </button>

      <span class="toolbar-divider" aria-hidden="true"></span>

      <!-- Начертание: подсвечено, если включено у текста под курсором -->
      <button
        v-for="item in markButtons"
        :key="item.key"
        type="button"
        class="btn btn-square btn-sm"
        :class="item.active ? 'btn-primary' : 'btn-light'"
        :title="item.label"
        :aria-label="item.label"
        :aria-pressed="item.active ? 'true' : 'false'"
        @click="item.run"
      >
        <i :class="item.icon"></i>
      </button>

      <span class="toolbar-divider" aria-hidden="true"></span>

      <!-- Заголовки и списки — только в окне со всем текстом: у пунктов своя нумерация -->
      <template v-if="props.editor">
        <button
          v-for="item in blockButtons"
          :key="item.key"
          type="button"
          class="btn btn-square btn-sm"
          :class="item.active ? 'btn-primary' : 'btn-light'"
          :title="item.label"
          :aria-label="item.label"
          :aria-pressed="item.active ? 'true' : 'false'"
          @click="item.run"
        >
          <i :class="item.icon"></i>
        </button>

        <span class="toolbar-divider" aria-hidden="true"></span>
      </template>

      <!-- Выравнивание абзаца под курсором -->
      <button
        v-for="item in alignButtons"
        :key="item.key"
        type="button"
        class="btn btn-square btn-sm"
        :class="item.active ? 'btn-primary' : 'btn-light'"
        :title="item.label"
        :aria-label="item.label"
        :aria-pressed="item.active ? 'true' : 'false'"
        @click="item.run"
      >
        <i :class="item.icon"></i>
      </button>

      <span class="toolbar-divider" aria-hidden="true"></span>

      <dropdownMenu :dropdownArrow="false" position="left">
        <template #btn_content>
          <button type="button" class="btn btn-light btn-sm whitespace-nowrap">
            <i class="ph ph-table"></i>
            {{ inTable ? $t("table.work") : $t("table.title") }}
          </button>
        </template>

        <template #menu_content>
          <template v-if="inTable">
            <li>
              <button type="button" @click="run((c) => c.addColumnAfter())">
                <i class="ph ph-list rotate-90"></i>
                {{ $t("table.columns.add") }}
              </button>
            </li>
            <li>
              <button type="button" @click="run((c) => c.addRowAfter())">
                <i class="ph ph-list"></i>
                {{ $t("table.rows.add") }}
              </button>
            </li>
            <li>
              <button type="button" @click="run((c) => c.mergeCells())">
                <i class="ph ph-arrows-out"></i>
                {{ $t("table.merge") }}
              </button>
            </li>
            <!-- Удалить лишнее, не удаляя всю таблицу -->
            <li>
              <button type="button" class="!text-red-500" @click="run((c) => c.deleteColumn())">
                <i class="ph ph-minus"></i>
                {{ $t("table.columns.delete") }}
              </button>
            </li>
            <li>
              <button type="button" class="!text-red-500" @click="run((c) => c.deleteRow())">
                <i class="ph ph-minus"></i>
                {{ $t("table.rows.delete") }}
              </button>
            </li>
            <li>
              <button type="button" class="!text-red-500" @click="openDeleteTableModal()">
                <i class="ph ph-trash"></i>
                {{ $t("table.delete.title") }}
              </button>
            </li>
          </template>
          <li v-else>
            <button type="button" @click="openTableModal()">
              <i class="ph ph-plus"></i>
              {{ $t("table.add") }}
            </button>
          </li>
        </template>
      </dropdownMenu>

    </div>
  </stickyBox>
</template>

<script setup>
import { computed, inject, onBeforeUnmount, ref, watch } from "vue";
import stickyBox from "./stickyBox.vue";
import dropdownMenu from "./dropdownMenu.vue";

const { t } = useI18n();

const props = defineProps({
  // Редактор со всем текстом документа: панель работает только с ним.
  // Не передан — панель общая на все пункты и работает с тем, где курсор
  editor: {
    type: Object,
    default: null,
  },
});

const showTableModal = inject("openTableModal");
const showDeleteTableModal = inject("openDeleteTableModal");

// Окна таблицы работают с активным редактором, а курсора в тексте могло ещё не быть
const openTableModal = () => {
  if (props.editor) context?.setActiveEditor(props.editor);
  showTableModal();
};
const openDeleteTableModal = () => {
  if (props.editor) context?.setActiveEditor(props.editor);
  showDeleteTableModal();
};

// Активный редактор — пункт, в который кликнули последним (одна панель на все пункты)
const context = inject("activeEditorContext", null);
const editor = computed(() => props.editor || context?.activeEditor.value || null);

/* ---------- Состояние кнопок следует за курсором ---------- */

// Состояние TipTap не реактивно для Vue: после каждого изменения документа или курсора
// увеличиваем счётчик, и вычисляемые свойства ниже пересчитываются
const version = ref(0);
const bump = () => version.value++;

let subscribed = null;

const unsubscribe = () => {
  subscribed?.off("transaction", bump);
  subscribed?.off("focus", bump);
  subscribed = null;
};

watch(
  editor,
  (value) => {
    unsubscribe();
    if (value) {
      value.on("transaction", bump);
      value.on("focus", bump);
      subscribed = value;
    }
    bump();
  },
  { immediate: true },
);

onBeforeUnmount(unsubscribe);

const isActive = (...args) => {
  version.value; // зависимость от счётчика
  return Boolean(editor.value?.isActive(...args));
};

const can = (name) => {
  version.value;
  return Boolean(editor.value?.can()[name]?.());
};

// Команда в активном пункте: возвращаем фокус туда, где был курсор
const run = (command) => {
  if (!editor.value) return;
  command(editor.value.chain().focus()).run();
};

const inTable = computed(() => isActive("table"));

const historyButtons = computed(() => [
  { key: "undo", icon: "ph ph-arrow-counter-clockwise", label: t("text.undo"), enabled: can("undo"), run: () => run((c) => c.undo()) },
  { key: "redo", icon: "ph ph-arrow-clockwise", label: t("text.redo"), enabled: can("redo"), run: () => run((c) => c.redo()) },
]);

const markButtons = computed(() => [
  { key: "bold", icon: "ph ph-text-b", label: t("text.bold"), active: isActive("bold"), run: () => run((c) => c.toggleBold()) },
  { key: "italic", icon: "ph ph-text-italic", label: t("text.italic"), active: isActive("italic"), run: () => run((c) => c.toggleItalic()) },
  { key: "underline", icon: "ph ph-text-underline", label: t("text.underline"), active: isActive("underline"), run: () => run((c) => c.toggleUnderline()) },
  { key: "strike", icon: "ph ph-text-strikethrough", label: t("text.strikethrough"), active: isActive("strike"), run: () => run((c) => c.toggleStrike()) },
]);

const blockButtons = computed(() => [
  { key: "h2", icon: "ph ph-text-h-one", label: t("text.title"), active: isActive("heading", { level: 2 }), run: () => run((c) => c.toggleHeading({ level: 2 })) },
  { key: "h3", icon: "ph ph-text-h-two", label: t("text.subtitle"), active: isActive("heading", { level: 3 }), run: () => run((c) => c.toggleHeading({ level: 3 })) },
  { key: "ol", icon: "ph ph-list-numbers", label: t("text.ol"), active: isActive("orderedList"), run: () => run((c) => c.toggleOrderedList()) },
  { key: "ul", icon: "ph ph-list-bullets", label: t("text.li"), active: isActive("bulletList"), run: () => run((c) => c.toggleBulletList()) },
]);

// Выравнивание по ширине — самое частое в договорах
const ALIGNS = [
  { key: "left", icon: "ph ph-text-align-left", label: "text.text_left" },
  { key: "center", icon: "ph ph-text-align-center", label: "text.text_center" },
  { key: "right", icon: "ph ph-text-align-right", label: "text.text_right" },
  { key: "justify", icon: "ph ph-text-align-justify", label: "text.text_justify" },
];

const alignButtons = computed(() => {
  // Без явного выравнивания абзац пункта выровнен по левому краю, а свободный текст —
  // по ширине, как в PDF
  const current =
    ALIGNS.find((a) => isActive({ textAlign: a.key }))?.key || (props.editor ? "justify" : "left");

  return ALIGNS.map((a) => ({
    key: a.key,
    icon: a.icon,
    label: t(a.label),
    active: Boolean(editor.value) && current === a.key,
    run: () => run((c) => c.setTextAlign(a.key)),
  }));
});
</script>
