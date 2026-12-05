<template>
  <li class="!border-none" :ref="(el) => setItemRef(el, node.point_id)">
    <div
      class="point-card rounded-xl"
      :class="{
        'point-highlight': isHighlighted(node.point_id),
        'point-removing': isRemoving(node.point_id),
        'point-empty': showEmpty,
      }"
      :style="{ '--point-highlight-ms': `${POINT_HIGHLIGHT_MS}ms`, '--point-remove-ms': `${POINT_REMOVE_MS}ms` }"
    >
      <!-- HEADER -->
      <div class="p-3 bg-inactive rounded-t-xl border-inactive !border-b-0">
        <div class="flex justify-between items-center gap-2">
          <!-- Раздел с подпунктами можно свернуть (если форма это поддерживает) -->
          <button
            v-if="canCollapse"
            type="button"
            class="point-toggle"
            :aria-expanded="isCollapsed ? 'false' : 'true'"
            :aria-controls="`point-body-${node.point_id}`"
            :title="$t(isCollapsed ? 'pages.documents.point.expand' : 'pages.documents.point.collapse')"
            @click="pointCollapse.toggle(node.point_id)"
          >
            <i
              class="pi pi-chevron-down point-toggle-chevron"
              :class="{ collapsed: isCollapsed }"
              aria-hidden="true"
            ></i>
            <b class="whitespace-nowrap">{{ pointTitle }}</b>
            <span v-if="isCollapsed" class="point-toggle-summary">{{ summary }}</span>
          </button>
          <b v-else>{{ pointTitle }}</b>

          <div class="flex items-center gap-1 shrink-0">
            <!-- Частые действия — одной кнопкой, без меню -->
            <button
              type="button"
              class="btn btn-square btn-light btn-sm"
              :aria-label="$t('pages.documents.point.add_after', { num: label })"
              :title="$t('pages.documents.point.add_after', { num: label })"
              @click="addPoint"
            >
              <i class="pi pi-plus"></i>
            </button>

            <dropdownMenu :dropdownArrow="false" position="right">
              <template #btn_content>
                <button
                  type="button"
                  class="btn btn-square btn-light btn-sm"
                  :aria-label="$t('pages.documents.point.actions', { num: label })"
                  :title="$t('pages.documents.point.actions', { num: label })"
                >
                  <i class="pi pi-ellipsis-v"></i>
                </button>
              </template>

              <template #menu_content>
                <li v-if="canAddSub">
                  <button type="button" @click="addSubPoint">
                    <i class="pi pi-plus-circle"></i>
                    {{ $t("pages.documents.point.sub.add") }}
                  </button>
                </li>

                <li v-if="index > 0">
                  <button type="button" @click="move(-1)">
                    <i class="pi pi-arrow-up"></i> {{ $t("move_up") }}
                  </button>
                </li>

                <li v-if="index + 1 < parentList.length">
                  <button type="button" @click="move(1)">
                    <i class="pi pi-arrow-down"></i> {{ $t("move_down") }}
                  </button>
                </li>

                <!-- Уровень: сделать подпунктом предыдущего / поднять на уровень выше -->
                <li v-if="canIndent">
                  <button type="button" @click="indent">
                    <i class="pi pi-angle-right"></i> {{ $t("pages.documents.point.indent") }}
                  </button>
                </li>

                <li v-if="canOutdent">
                  <button type="button" @click="outdent">
                    <i class="pi pi-angle-left"></i> {{ $t("pages.documents.point.outdent") }}
                  </button>
                </li>

                <li v-if="parentList.length > 1 || props.path.length > 1">
                  <button type="button" class="!text-red-500" @click="removePoint">
                    <i class="pi pi-trash"></i> {{ $t("delete") }}
                  </button>
                </li>
              </template>
            </dropdownMenu>
          </div>
        </div>
      </div>

      <!-- EDITOR (v-show: свёрнутый раздел сохраняет редакторы и их содержимое) -->
      <div
        v-show="!isCollapsed"
        :id="`point-body-${node.point_id}`"
        class="p-3 border-inactive rounded-b-xl"
      >
        <div class="custom-grid">
          <!-- Сервер отклонил пустой пункт — показываем, какой именно -->
          <p v-if="showEmpty" class="col-span-12 text-danger text-sm mb-0" role="alert">
            <i class="pi pi-exclamation-circle mr-1" aria-hidden="true"></i>
            {{ $t("pages.documents.point.empty_error") }}
          </p>

          <textEditor
            :modelValue="node.content"
            @update:modelValue="(val) => updatePoint(val)"
          />
          <div class="col-span-12" v-if="node.children?.length">
            <TransitionGroup
              tag="ul"
              class="list-group nowrap"
              :move="{ transition: { duration: 0.3 } }"
            >
              <PointItem
                v-for="(child, i) in node.children"
                :key="child.point_id"
                :node="child"
                :index="i"
                :parentList="node.children"
                :outerList="parentList"
                :path="[...path, i]"
              />
            </TransitionGroup>
          </div>
        </div>
      </div>
    </div>
  </li>
</template>

<script setup>
import { computed, inject, nextTick, onUnmounted, ref } from "vue";
import dropdownMenu from "../ui/dropdownMenu.vue";
import textEditor from "../ui/textEditor.vue";
import {
  usePointEditor,
  createPoint,
  subtreeDepth,
  POINT_HIGHLIGHT_MS,
  POINT_REMOVE_MS,
  POINT_MAX_DEPTH,
} from "../../composables/usePointEditor";

defineOptions({ name: "PointItem" });

const props = defineProps({
  node: {
    type: Object,
    required: true,
  },
  index: {
    type: Number,
    required: true,
  },
  parentList: {
    type: Array,
    required: true,
  },
  // Список, в котором лежит родитель этого пункта (для «поднять уровень»); у верхнего уровня — нет
  outerList: {
    type: Array,
    default: null,
  },
  path: {
    type: Array,
    required: true,
  },
});

const { t } = useI18n();
const itemRefs = inject("itemRefs");
const { flash, isHighlighted, isRemoving, remove } = usePointEditor();

// Сервер вернул ошибку текста («пункт пустой») — подсвечиваем пустые пункты
const pointErrors = inject("pointErrors", ref(false));

// Сворачивание разделов: { collapsed: Ref<Set<point_id>>, toggle(id) } — передаёт форма
const pointCollapse = inject("pointCollapse", null);

const canCollapse = computed(
  () => Boolean(pointCollapse) && props.node.children?.length > 0,
);
const isCollapsed = computed(
  () => canCollapse.value && pointCollapse.collapsed.value.has(props.node.point_id),
);

const plainText = (html) =>
  String(html || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();

// Текст пункта без разметки — для заголовка свёрнутого раздела
const summary = computed(() => plainText(props.node.content));

const showEmpty = computed(() => Boolean(pointErrors.value) && summary.value === "");

// label типа 1.2.3
const label = computed(() => props.path.map((i) => i + 1).join("."));
const pointTitle = computed(() => `${t("pages.documents.point.title")} ${label.value}`);

const depth = computed(() => props.path.length);
const canAddSub = computed(() => depth.value < POINT_MAX_DEPTH);

// Сдвиг вправо: станет последним подпунктом предыдущего пункта (если глубина позволяет)
const canIndent = computed(
  () => props.index > 0 && depth.value + subtreeDepth(props.node) <= POINT_MAX_DEPTH,
);
const canOutdent = computed(() => Boolean(props.outerList) && depth.value > 1);

// Своя ссылка на элемент: при переносе на другой уровень старая карточка удаляется,
// а новая уже записала себя — старая не должна стереть чужую ссылку
let ownElement = null;

const setItemRef = (el, id) => {
  if (el) {
    ownElement = el;
    itemRefs.value[id] = el;
  }
};

const updatePoint = (value) => {
  props.node.content = value;
};

// Показать пункт: прокрутить к нему, подсветить, при необходимости — курсор в его текст
const reveal = async (id, { focus = false } = {}) => {
  flash(id);
  await nextTick();

  const el = itemRefs.value[id];
  if (!el) return;

  const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });

  if (focus) {
    // Редактор монтируется чуть позже самой карточки
    setTimeout(() => el.querySelector(".ProseMirror")?.focus(), 60);
  }
};

// ===== ACTIONS =====

const addPoint = () => {
  const item = createPoint();
  const index = props.parentList.findIndex((p) => p.point_id === props.node.point_id);

  props.parentList.splice(index + 1, 0, item);
  reveal(item.point_id, { focus: true });
};

const addSubPoint = () => {
  if (!props.node.children) props.node.children = [];

  const item = createPoint();
  props.node.children.push(item);

  // Свёрнутый раздел — раскрываем, иначе новый подпункт не виден
  if (isCollapsed.value) pointCollapse.toggle(props.node.point_id);

  reveal(item.point_id, { focus: true });
};

const removePoint = () => {
  remove(props.parentList, props.node.point_id, {
    label: label.value,
    owner: itemRefs,
  });
};

const move = (direction) => {
  const list = props.parentList;
  const from = list.findIndex((p) => p.point_id === props.node.point_id);
  const to = from + direction;

  if (from === -1 || to < 0 || to >= list.length) return;

  [list[from], list[to]] = [list[to], list[from]];
  reveal(props.node.point_id);
};

const indent = () => {
  const list = props.parentList;
  const from = list.findIndex((p) => p.point_id === props.node.point_id);
  if (from <= 0) return;

  const target = list[from - 1];
  const [item] = list.splice(from, 1);

  if (!target.children) target.children = [];
  target.children.push(item);

  // Раздел, куда переехал пункт, мог быть свёрнут
  if (pointCollapse?.collapsed.value.has(target.point_id)) pointCollapse.toggle(target.point_id);

  reveal(item.point_id);
};

const outdent = () => {
  const outer = props.outerList;
  if (!outer) return;

  const parentIndex = outer.findIndex((p) => p.children === props.parentList);
  const from = props.parentList.findIndex((p) => p.point_id === props.node.point_id);
  if (parentIndex === -1 || from === -1) return;

  const [item] = props.parentList.splice(from, 1);
  outer.splice(parentIndex + 1, 0, item);

  reveal(item.point_id);
};

onUnmounted(() => {
  if (itemRefs.value[props.node.point_id] === ownElement) {
    delete itemRefs.value[props.node.point_id];
  }
});
</script>
