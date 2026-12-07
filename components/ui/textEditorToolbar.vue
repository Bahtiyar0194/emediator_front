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
            <i class="pi pi-table"></i>
            {{ inTable ? $t("table.work") : $t("table.title") }}
          </button>
        </template>

        <template #menu_content>
          <template v-if="inTable">
            <li>
              <button type="button" @click="run((c) => c.addColumnAfter())">
                <i class="pi pi-bars rotate-90"></i>
                {{ $t("table.columns.add") }}
              </button>
            </li>
            <li>
              <button type="button" @click="run((c) => c.addRowAfter())">
                <i class="pi pi-bars"></i>
                {{ $t("table.rows.add") }}
              </button>
            </li>
            <li>
              <button type="button" @click="run((c) => c.mergeCells())">
                <i class="pi pi-window-maximize"></i>
                {{ $t("table.merge") }}
              </button>
            </li>
            <!-- Удалить лишнее, не удаляя всю таблицу -->
            <li>
              <button type="button" class="!text-red-500" @click="run((c) => c.deleteColumn())">
                <i class="pi pi-minus"></i>
                {{ $t("table.columns.delete") }}
              </button>
            </li>
            <li>
              <button type="button" class="!text-red-500" @click="run((c) => c.deleteRow())">
                <i class="pi pi-minus"></i>
                {{ $t("table.rows.delete") }}
              </button>
            </li>
            <li>
              <button type="button" class="!text-red-500" @click="openDeleteTableModal()">
                <i class="pi pi-trash"></i>
                {{ $t("table.delete.title") }}
              </button>
            </li>
          </template>
          <li v-else>
            <button type="button" @click="openTableModal()">
              <i class="pi pi-plus"></i>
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

const openTableModal = inject("openTableModal");
const openDeleteTableModal = inject("openDeleteTableModal");

// Активный редактор — пункт, в который кликнули последним (одна панель на все пункты)
const context = inject("activeEditorContext", null);
const editor = computed(() => context?.activeEditor.value || null);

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
  { key: "undo", icon: "bi bi-arrow-counterclockwise", label: t("text.undo"), enabled: can("undo"), run: () => run((c) => c.undo()) },
  { key: "redo", icon: "bi bi-arrow-clockwise", label: t("text.redo"), enabled: can("redo"), run: () => run((c) => c.redo()) },
]);

const markButtons = computed(() => [
  { key: "bold", icon: "bi bi-type-bold", label: t("text.bold"), active: isActive("bold"), run: () => run((c) => c.toggleBold()) },
  { key: "italic", icon: "bi bi-type-italic", label: t("text.italic"), active: isActive("italic"), run: () => run((c) => c.toggleItalic()) },
  { key: "underline", icon: "bi bi-type-underline", label: t("text.underline"), active: isActive("underline"), run: () => run((c) => c.toggleUnderline()) },
  { key: "strike", icon: "bi bi-type-strikethrough", label: t("text.strikethrough"), active: isActive("strike"), run: () => run((c) => c.toggleStrike()) },
]);

// Выравнивание по ширине — самое частое в договорах
const ALIGNS = [
  { key: "left", icon: "bi bi-text-left", label: "text.text_left" },
  { key: "center", icon: "bi bi-text-center", label: "text.text_center" },
  { key: "right", icon: "bi bi-text-right", label: "text.text_right" },
  { key: "justify", icon: "bi bi-justify", label: "text.text_justify" },
];

const alignButtons = computed(() => {
  // Без явного выравнивания абзац выровнен по левому краю
  const current = ALIGNS.find((a) => a.key !== "left" && isActive({ textAlign: a.key }))?.key || "left";

  return ALIGNS.map((a) => ({
    key: a.key,
    icon: a.icon,
    label: t(a.label),
    active: Boolean(editor.value) && current === a.key,
    run: () => run((c) => c.setTextAlign(a.key)),
  }));
});
</script>
