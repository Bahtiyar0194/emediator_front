<template>
  <div class="custom-grid">
    <!-- Название шага уже есть в индикаторе мастера — отдельный заголовок не нужен -->

    <stepName :num="1" :title="$t('pages.documents.select_agreement_type')" />

    <!-- Тип выбран: список свёрнут до выбранной карточки — форма сразу под ней,
         а случайно сменить тип (и потерять введённое) нельзя -->
    <div v-if="selectedLeaf && !typeListOpen" class="col-span-12">
      <div class="type-chosen">
        <div class="type-card selected type-card-static">
          <span class="type-card-icon" aria-hidden="true">
            <i :class="typeIcon(selectedLeaf)"></i>
          </span>
          <span class="type-card-info">
            <span class="type-card-name">{{ selectedLeaf.name }}</span>
            <span class="type-card-hint">{{ typeHint(selectedLeaf) }}</span>
          </span>
          <i class="pi pi-check-circle type-card-mark" aria-hidden="true"></i>
        </div>
        <button type="button" class="btn btn-light btn-sm" @click="openTypeList">
          <i class="pi pi-pencil"></i>
          {{ $t("pages.documents.agreement.type_change") }}
        </button>
      </div>
    </div>

    <template v-else>
      <!-- Поиск — когда типов больше, чем удобно просматривать -->
      <div v-if="leaves.length > SEARCH_THRESHOLD" class="col-span-12">
        <div class="form-group-border active">
          <i class="pi pi-search" aria-hidden="true"></i>
          <input
            :id="`${uid}-search`"
            ref="searchInput"
            v-model="search"
            type="search"
            autocomplete="off"
            placeholder=" "
          />
          <label :for="`${uid}-search`">{{ $t("pages.documents.agreement.type_search") }}</label>
        </div>
      </div>

      <!-- Ошибка выбора типа: не выбран или тип недоступен -->
      <div v-if="typeError" class="col-span-12">
        <alert :className="'danger'">
          <p :id="`${uid}-error`" class="mb-0" role="alert">
            <i class="pi pi-exclamation-circle mr-1" aria-hidden="true"></i>
            {{ typeError }}
          </p>
        </alert>
      </div>

      <!-- Смена типа при заполненной форме — сначала подтверждение -->
      <div v-if="pendingLeaf" class="col-span-12">
        <div class="undo-bar" role="alert">
          <i class="pi pi-exclamation-triangle text-warning" aria-hidden="true"></i>
          <span class="undo-bar-text">
            {{
              $t("pages.documents.agreement.type_change_confirm", {
                from: selectedLeaf?.name || "",
                to: pendingLeaf.name,
              })
            }}
          </span>
          <button type="button" class="btn btn-sm btn-outline-danger" @click="confirmTypeChange">
            {{ $t("pages.documents.agreement.type_change_ok") }}
          </button>
          <button type="button" class="btn btn-sm btn-light" @click="cancelTypeChange">
            {{ $t("cancel") }}
          </button>
        </div>
      </div>

      <div class="col-span-12">
        <div
          v-if="filteredLeaves.length"
          class="type-list"
          role="radiogroup"
          :aria-label="$t('pages.documents.select_agreement_type')"
          :aria-invalid="typeError ? 'true' : null"
          :aria-describedby="typeError ? `${uid}-error` : null"
        >
          <label
            v-for="leaf in filteredLeaves"
            :key="leaf.id"
            class="type-card"
            :class="{ selected: leaf.id === docData.agreement_type_id, pending: leaf.id === pendingLeaf?.id }"
          >
            <input
              type="radio"
              class="sr-only"
              :name="`${uid}-type`"
              :value="leaf.id"
              :checked="leaf.id === docData.agreement_type_id"
              @change="pickType(leaf, $event)"
            />
            <span class="type-card-icon" aria-hidden="true">
              <i :class="typeIcon(leaf)"></i>
            </span>
            <span class="type-card-info">
              <span class="type-card-name">{{ leaf.name }}</span>
              <span class="type-card-hint">{{ typeHint(leaf) }}</span>
            </span>
            <i class="pi pi-check-circle type-card-mark" aria-hidden="true"></i>
          </label>
        </div>

        <div v-else class="flex flex-wrap items-center gap-3">
          <p class="text-inactive mb-0">{{ $t("nothing_was_found_for_your_query") }}</p>
          <button type="button" class="btn btn-sm btn-light" @click="search = ''">
            <i class="pi pi-times"></i>
            {{ $t("pages.documents.mediator.select.reset_search") }}
          </button>
        </div>

        <!-- Передумали менять тип — свернуть список обратно -->
        <button
          v-if="selectedLeaf"
          type="button"
          class="btn btn-light btn-sm mt-3"
          @click="closeTypeList"
        >
          <i class="pi pi-angle-up"></i>
          {{ $t("pages.documents.agreement.type_keep", { name: selectedLeaf.name }) }}
        </button>
      </div>
    </template>

    <!-- Язык соглашения: на нём будут шапка, текст и подписи PDF -->
    <div class="col-span-12 lg:col-span-4">
      <div class="form-group-border select active label-active">
        <i class="pi pi-language"></i>
        <select
          :id="`${uid}-lang`"
          :value="docData.agreement_lang"
          :aria-describedby="`${uid}-lang-hint`"
          @change="onUserSelectLang($event.target.value)"
        >
          <option v-for="lang in documentLangs" :key="lang.code" :value="lang.code">
            {{ lang.name }}
          </option>
        </select>
        <label :for="`${uid}-lang`">{{ $t("pages.documents.agreement.language") }}</label>
      </div>
    </div>

    <div class="col-span-12 lg:col-span-8 lg:self-center">
      <p :id="`${uid}-lang-hint`" class="field-hint">
        <i class="pi pi-info-circle" aria-hidden="true"></i>
        {{ $t("pages.documents.agreement.language_hint") }}
      </p>
    </div>

    <!-- Язык сменился и заменил текст соглашения — прежний можно вернуть -->
    <div v-if="undoState" class="col-span-12">
      <div class="undo-bar" role="status">
        <i class="pi pi-replay text-corp" aria-hidden="true"></i>
        <span class="undo-bar-text">{{ undoState.message }}</span>
        <button type="button" class="btn btn-sm btn-outline-primary" @click="undoReplace">
          <i class="pi pi-undo"></i>
          {{ $t("pages.documents.contract.undo") }}
        </button>
        <button
          type="button"
          class="btn btn-sm btn-light"
          :aria-label="$t('pages.documents.contract.dismiss')"
          :title="$t('pages.documents.contract.dismiss')"
          @click="undoState = null"
        >
          <i class="pi pi-times"></i>
        </button>
      </div>
    </div>

    <!-- Отсюда начинается форма выбранного типа — к ней прокручиваем после выбора -->
    <div ref="typeFormAnchor" class="col-span-12 h-0" aria-hidden="true"></div>

    <!-- display: contents — форма остаётся в сетке; ввод в ней отмечает её заполненной -->
    <div class="contents" @input="typeFormDirty = true" @change="typeFormDirty = true">
      <component :is="currentComponent" v-bind="modalProps" />
    </div>
  </div>
</template>
<script setup>
import { useAgreementTypeSelect } from "../../composables/useAgreementTypeSelect";
import stepName from "../ui/stepName.vue";
import alert from "../ui/alert.vue";
import { documentLangs } from "../../utils/documentLangs";
import { uniqueId } from "../../utils/uniqueId";
const props = defineProps({
  errors: {
    type: Object,
    required: true,
  },
  agreementTypes: {
    type: Object,
    required: true,
  },
  docData: {
    type: Object,
    required: true,
  },
  mode: {
    type: Object,
    required: true
  }
});

const { errors, agreementTypes, docData, mode } = toRefs(props);

const setAgreementLang = inject("setAgreementLang");
const points = inject("points", ref([]));
const myTemplates = inject("myTemplates", ref([]));
const { t } = useI18n();

/* ---------- Смена языка: отмена замены текста ---------- */

// Текст пунктов виден только у произвольного соглашения и у соглашения по своему шаблону
const TEXT_COMPONENTS = ["arbitary", "custom"];

// Снимок не меняется и не отображается (кроме сообщения) — глубокая реактивность не нужна
const undoState = shallowRef(null);

const hasText = (list) =>
  (list || []).some(
    (point) =>
      String(point.content || "").replace(/<[^>]*>|&nbsp;|\s/g, "") !== "" || hasText(point.children),
  );

// Выбранный тип — с редактируемым текстом?
const isTextType = () => TEXT_COMPONENTS.includes(selectedLeaf.value?.component);

const onUserSelectLang = async (lang) => {
  // Без копии: при замене текста setAgreementLang присваивает новый массив пунктов,
  // а прежний больше никто не меняет — он и есть снимок для «Вернуть»
  const snapshot = {
    lang: docData.value.agreement_lang,
    template: { ...docData.value.custom_template },
    points: points.value,
  };

  await setAgreementLang(lang);

  // Текст не заменился (например, шаблон уже на этом языке) или терять было нечего
  const replaced = points.value !== snapshot.points;

  if (!replaced || !isTextType() || !hasText(snapshot.points)) {
    undoState.value = null;
    return;
  }

  const langName = documentLangs.find((item) => item.code === docData.value.agreement_lang)?.name;
  const template = myTemplates.value.find((tpl) => tpl.template_id === docData.value.custom_template.id);

  undoState.value = {
    ...snapshot,
    message: template
      ? t("pages.documents.agreement.replaced_template", { name: template.template_name })
      : t("pages.documents.agreement.replaced_typical", { lang: langName }),
  };
};

const undoReplace = async () => {
  const snapshot = undoState.value;
  if (!snapshot) return;

  undoState.value = null;
  docData.value.agreement_lang = snapshot.lang;
  Object.assign(docData.value.custom_template, snapshot.template);

  // Редакторы пунктов сами подхватывают прежний текст — пустой список не нужен
  points.value = snapshot.points;
};

const {
  leaves,
  selectedLeaf,
  currentComponent,
  modalProps,
  init,
  select: selectType,
} = useAgreementTypeSelect({
  treeRef: agreementTypes,
  modeRef: mode,
  modelRef: docData,
  errorsRef: errors,
  t,
});

/* ---------- Свёрнутый список и смена типа ---------- */

// Список открыт, пока тип не выбран; после выбора — сворачивается до карточки выбранного
const typeListOpen = ref(!selectedLeaf.value);
const typeFormAnchor = ref(null);
const searchInput = ref(null);

// В форме типа что-то ввели (при редактировании — данные уже есть)
const typeFormDirty = ref(mode.value === "edit" && Boolean(docData.value.agreement_type_id));

// Тип, на который хотят сменить заполненную форму, — ждёт подтверждения
const pendingLeaf = ref(null);

const openTypeList = async () => {
  typeListOpen.value = true;
  await nextTick();
  searchInput.value?.focus();
};

const closeTypeList = () => {
  pendingLeaf.value = null;
  typeListOpen.value = false;
};

const applyType = async (leaf) => {
  pendingLeaf.value = null;
  selectType(leaf);
  typeFormDirty.value = false;
  typeListOpen.value = false;
  search.value = "";

  // Форма появилась под выбранной карточкой — показываем её
  await nextTick();
  const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  typeFormAnchor.value?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
};

const pickType = (leaf, event) => {
  if (leaf.id === docData.value.agreement_type_id) {
    closeTypeList();
    return;
  }

  // Форма заполнена — не стираем её молча: возвращаем отметку и спрашиваем
  if (selectedLeaf.value && typeFormDirty.value) {
    event.target.checked = false;
    pendingLeaf.value = leaf;
    return;
  }

  applyType(leaf);
};

const confirmTypeChange = () => {
  if (pendingLeaf.value) applyType(pendingLeaf.value);
};

const cancelTypeChange = () => {
  pendingLeaf.value = null;
};

// Сервер не принял тип — список снова открыт, чтобы выбрать другой
watch(
  () => errors.value?.agreement_type_id,
  (value) => {
    if (value) typeListOpen.value = true;
  },
);

/* ---------- Карточки типов ---------- */

const uid = uniqueId("agreement-type");
const SEARCH_THRESHOLD = 8;
const search = ref("");

// Поиск по названию типа и разделам, в которых он лежит («алим», «аренда»)
const filteredLeaves = computed(() => {
  const query = search.value.trim().toLocaleLowerCase();

  if (!query) return leaves.value;

  return leaves.value.filter((leaf) =>
    [leaf.name, ...leaf.path].some((text) => text.toLocaleLowerCase().includes(query)),
  );
});

const TYPE_ICONS = {
  arbitary: "pi pi-pencil",
  custom: "pi pi-bookmark",
  debtRepayment: "pi pi-wallet",
  alimonyPayments: "pi pi-users",
  rentCar: "pi pi-car",
  determiningPlace: "pi pi-home",
};

const typeIcon = (leaf) => TYPE_ICONS[leaf.component] || "pi pi-file";

// Подпись карточки: раздел права для готовых форм, пояснение — для своего текста
const typeHint = (leaf) => {
  if (TEXT_COMPONENTS.includes(leaf.component)) {
    return t(`pages.documents.agreement.type_hint.${leaf.component}`);
  }

  return leaf.path.join(" › ");
};

// Ошибка сервера по типу: не выбран — просим выбрать, выбран — показываем причину
const typeError = computed(() => {
  const serverErrors = errors.value?.agreement_type_id;

  if (!serverErrors) return null;

  return docData.value.agreement_type_id
    ? serverErrors[0]
    : t("pages.documents.agreement.type_required");
});

watch(
  () => agreementTypes.value,
  () => {
    init();
    // Справочник загрузился позже — выбранный тип показываем свёрнутым
    if (selectedLeaf.value && !pendingLeaf.value) typeListOpen.value = false;
  },
  { immediate: true },
);
</script>
