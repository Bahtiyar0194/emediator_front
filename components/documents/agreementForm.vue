<template>
  <div class="custom-grid">
    <!-- Название шага уже есть в индикаторе мастера — отдельный заголовок не нужен -->

    <stepName :num="1" :title="$t('pages.documents.select_agreement_type')" />

    <!-- Поиск — когда типов больше, чем удобно просматривать -->
    <div v-if="leaves.length > SEARCH_THRESHOLD" class="col-span-12">
      <div class="form-group-border active">
        <i class="pi pi-search" aria-hidden="true"></i>
        <input
          :id="`${uid}-search`"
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
          :class="{ selected: leaf.id === docData.agreement_type_id }"
        >
          <input
            type="radio"
            class="sr-only"
            :name="`${uid}-type`"
            :value="leaf.id"
            :checked="leaf.id === docData.agreement_type_id"
            @change="selectType(leaf)"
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

      <p v-else class="text-inactive mb-0">
        {{ $t("nothing_was_found_for_your_query") }}
      </p>
    </div>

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

    <component :is="currentComponent" v-bind="modalProps" />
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

const undoState = ref(null);

const clonePlain = (value) => JSON.parse(JSON.stringify(value ?? null));

const hasText = (list) =>
  (list || []).some(
    (point) =>
      String(point.content || "").replace(/<[^>]*>|&nbsp;|\s/g, "") !== "" || hasText(point.children),
  );

// Выбранный тип — с редактируемым текстом?
const isTextType = () => TEXT_COMPONENTS.includes(selectedLeaf.value?.component);

const onUserSelectLang = async (lang) => {
  const snapshot = {
    lang: docData.value.agreement_lang,
    template: { ...docData.value.custom_template },
    points: clonePlain(points.value),
  };

  await setAgreementLang(lang);

  // Текст не заменился (например, шаблон уже на этом языке) или терять было нечего
  const replaced = JSON.stringify(points.value) !== JSON.stringify(snapshot.points);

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

  // Сбрасываем и ждём один рендер, чтобы редакторы пунктов перемонтировались с прежним текстом
  points.value = [];
  await nextTick();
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
});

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
  },
  { immediate: true },
);
</script>
