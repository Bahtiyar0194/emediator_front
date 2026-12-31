<template>
  <div class="custom-grid">
    <!-- Название шага уже есть в индикаторе мастера — отдельный заголовок не нужен -->

    <!-- Договор уже подписан: он сохраняется без изменений, редактировать нечего -->
    <template v-if="contractLocked">
      <div class="col-span-12">
        <alert :className="'light'">
          <div class="flex flex-col items-center gap-2 py-2">
            <i class="ph-duotone ph-lock-simple text-3xl text-corp"></i>
            <p class="font-semibold mb-0">
              {{ $t("pages.documents.contract.locked.title") }}
            </p>
            <p class="text-sm mb-0">
              {{ $t("pages.documents.contract.locked.description") }}
            </p>
          </div>
        </alert>
      </div>

      <!-- Текст подписанного договора — только для чтения, с подставленными суммами, как в PDF -->
      <div v-if="contractPoints.length" class="col-span-12">
        <details class="signed-text" open>
          <summary>
            <i class="ph ph-file-text" aria-hidden="true"></i>
            {{ $t("pages.documents.contract.signed_text") }}
          </summary>
          <div v-if="isFreeText(filledPoints)" class="free-text free-text-view" v-html="signedHtml"></div>
          <pointsView v-else :points="filledPoints" />
        </details>
      </div>
    </template>

    <template v-else>
    <!-- 1. Текст договора (суммы оплаты медиатор пишет прямо в тексте) -->
    <stepName :num="1" :title="$t('pages.documents.contract.text')" />

    <div class="col-span-12 lg:col-span-4">
      <div class="form-group-border select active label-active">
        <i class="ph ph-translate"></i>
        <select
          :id="`${uid}-lang`"
          :value="docData.contract_lang"
          :aria-describedby="`${uid}-lang-hint`"
          @change="onUserSelectLang($event.target.value)"
        >
          <option v-for="lang in documentLangs" :key="lang.code" :value="lang.code">
            {{ lang.name }}
          </option>
        </select>
        <label :for="`${uid}-lang`">{{ $t("pages.documents.contract.language") }}</label>
      </div>
    </div>

    <!-- Основа договора — только если есть свои шаблоны: иначе в списке один «Типовой» -->
    <div v-if="hasTemplates" class="col-span-12 lg:col-span-8">
      <div class="form-group-border select active label-active">
        <i class="ph ph-file-text"></i>
        <select
          :id="`${uid}-template`"
          :value="docData.contract_template.id ?? ''"
          :aria-describedby="`${uid}-lang-hint`"
          @change="onUserSelectTemplate($event.target.value)"
        >
          <option value="">
            {{ $t("pages.documents.contract.typical") }}
          </option>
          <option
            v-for="option in myContractTemplates"
            :key="option.template_id"
            :value="option.template_id"
          >
            {{ templateLabel(option) }}
          </option>
        </select>
        <label :for="`${uid}-template`">{{
          $t("pages.documents.contract.custom_template.select")
        }}</label>
      </div>
    </div>

    <!-- Как язык и основа договора связаны; без шаблонов — где их создать -->
    <div class="col-span-12 lg:-mt-2" :class="{ 'lg:col-span-8 lg:mt-0 lg:self-center': !hasTemplates }">
      <p :id="`${uid}-lang-hint`" class="field-hint">
        <i class="ph ph-info" aria-hidden="true"></i>
        {{
          hasTemplates
            ? $t("pages.documents.contract.language_hint")
            : $t("pages.documents.contract.no_templates_hint")
        }}
      </p>
    </div>

    <!-- Выбранный шаблон: переименовать или удалить -->
    <div v-if="selectedTemplate" class="col-span-12">
      <templateActions
        :template="selectedTemplate"
        endpoint="/agreement/contract_templates"
        i18n-prefix="pages.documents.contract.custom_template"
        @renamed="onTemplateRenamed"
        @deleted="onTemplateDeleted"
      />
    </div>

    <!-- Текст только что заменён (язык или основа договора) — прежний можно вернуть -->
    <div v-if="undoState" class="col-span-12">
      <div class="undo-bar" role="status">
        <i class="ph ph-arrow-counter-clockwise text-corp" aria-hidden="true"></i>
        <span class="undo-bar-text">{{ undoState.message }}</span>
        <button type="button" class="btn btn-sm btn-outline-primary" @click="undoReplace">
          <i class="ph ph-arrow-counter-clockwise"></i>
          {{ $t("pages.documents.contract.undo") }}
        </button>
        <button
          type="button"
          class="btn btn-sm btn-light"
          :aria-label="$t('pages.documents.contract.dismiss')"
          :title="$t('pages.documents.contract.dismiss')"
          @click="undoState = null"
        >
          <i class="ph ph-x"></i>
        </button>
      </div>
    </div>

    <textModeSwitch
      :points="contractPoints"
      :lang="docData.contract_lang"
      :fresh="freshText"
      :sources="knownTexts"
      @replace="contractPoints = $event"
    />

    <!-- Шапка договора: стороны и медиатор, как в PDF -->
    <previewAgreement doctype="contract" open />

    <!-- Сумм отдельными полями нет: их пишут прямо в тексте (в типовом — пропуски «_______») -->
    <div v-if="contractPoints.length" class="col-span-12">
      <p class="field-hint">
        <i class="ph ph-info" aria-hidden="true"></i>
        {{ $t("pages.documents.contract.amounts_hint") }}
      </p>
    </div>

    <!-- Нет пунктов — свой текст; иначе текст сервера (например, «Пункт 2.1 договора пустой») -->
    <div v-if="errors['contract_points']" class="col-span-12">
      <p class="text-danger mb-0" role="alert">
        <i class="ph ph-warning-circle mr-1" aria-hidden="true"></i>
        {{
          contractPoints.length
            ? errors["contract_points"][0]
            : $t("pages.documents.contract.points_required")
        }}
      </p>
    </div>

    <div class="col-span-12">
      <template v-if="isFreeText(contractPoints)">
        <freeTextEditor
          :node="contractPoints[0]"
          doctype="contract"
          :invalid="Boolean(errors['contract_points'])"
          :typicalHtml="() => freshText(true)[0].content"
        />
        <p class="field-hint mt-3">
          <i class="ph ph-check-square" aria-hidden="true"></i>
          <span>{{ $t("pages.documents.text_mode.checklist") }}</span>
        </p>
      </template>

      <template v-else-if="contractPoints.length">
        <pointsOutline :points="contractPoints" />

        <pointRemovedBar />
        <textEditorToolbar />
        <TransitionGroup
          tag="ul"
          name="point"
          class="list-group nowrap"
        >
          <pointItem
            v-for="(point, i) in contractPoints"
            :key="point.point_id"
            :node="point"
            :index="i"
            :parentList="contractPoints"
          />
        </TransitionGroup>
      </template>

      <!-- Пунктов нет (например, все удалены): начать с нуля или вернуть типовой текст -->
      <div v-else class="btn-wrap">
        <button type="button" class="btn btn-light" @click="addFirstPoint">
          <i class="ph ph-plus"></i>
          {{ $t("pages.documents.point.add") }}
        </button>
        <button v-if="typicalContractPoints" type="button" class="btn btn-outline-primary" @click="insertTypical">
          <i class="ph ph-file-arrow-down"></i>
          {{ $t("pages.documents.contract.insert_typical") }}
        </button>
      </div>
    </div>

    <!-- 3. Сохранение как шаблон — отдельный раздел, а не часть текста -->
    <stepName :num="2" :title="$t('pages.documents.contract.template_section')" />

    <!-- Договор на основе шаблона: не сохранять / сохранить изменения в нём / сохранить как новый -->
    <div v-if="selectedTemplate" class="col-span-12">
      <div class="flex flex-col gap-2" role="radiogroup" :aria-label="$t('pages.documents.contract.template_section')">
        <label v-for="option in saveModes" :key="option.value" class="custom-radio">
          <input v-model="saveMode" type="radio" :name="`${uid}-save-mode`" :value="option.value" />
          <span>{{ option.label }}</span>
        </label>
      </div>
    </div>

    <div v-else class="col-span-12">
      <label class="custom-checkbox">
        <input type="checkbox" v-model="docData.contract_template.save" @change="focusTemplateName" />
        <span>{{ $t("pages.documents.contract.custom_template.save") }}</span>
      </label>
    </div>

    <div v-if="docData.contract_template.save === true" class="col-span-12">
      <div class="form-group-border active">
        <i class="ph ph-file-text" aria-hidden="true"></i>
        <input
          :id="`${uid}-template-name`"
          ref="templateNameInput"
          v-model="docData.contract_template.name"
          type="text"
          maxlength="255"
          autocomplete="off"
          placeholder=" "
          :aria-invalid="templateNameError ? 'true' : null"
        />
        <label :for="`${uid}-template-name`" :class="{ 'label-error': templateNameError }">
          {{ templateNameError || $t("pages.documents.contract.custom_template.name") }}
        </label>
      </div>
    </div>
    </template>
  </div>
</template>

<script setup>
import { computed, inject, nextTick, onMounted, provide, ref, shallowRef, watch } from "vue";
import pointItem from "./pointItem.vue";
import pointsOutline from "./pointsOutline.vue";
import pointRemovedBar from "./pointRemovedBar.vue";
import textModeSwitch from "./textModeSwitch.vue";
import freeTextEditor from "./freeTextEditor.vue";
import { isFreeText, hasText, sameText } from "../../utils/freeText";
import { sanitize } from "../../utils/sanitize";
import { createPoint } from "../../composables/usePointEditor";
import stepName from "../ui/stepName.vue";
import alert from "../ui/alert.vue";
import textEditorToolbar from "../ui/textEditorToolbar.vue";
import { documentLangs, templateLabel } from "../../utils/documentLangs";
import { amountForContract } from "../../utils/amountInWords";
import pointsView from "./pointsView.vue";
import templateActions from "./templateActions.vue";
import previewAgreement from "./previewAgreement.vue";
import { uniqueId } from "../../utils/uniqueId";

const props = defineProps({
  errors: {
    type: Object,
    required: true,
  },
  docData: {
    type: Object,
    required: true,
  },
  // Мастер передаёт ref с режимом ("create" | "edit"): toRefs вернёт его же, mode.value — строка
  mode: {
    type: [String, Object],
    required: false,
  },
});

const { errors, docData } = toRefs(props);
const { t } = useI18n();

const uid = uniqueId("contract");

const contractLocked = inject("contractLocked", ref(false));
const contractPoints = inject("contractPoints");
const myContractTemplates = inject("myContractTemplates");
const getMyContractTemplates = inject("getMyContractTemplates");
const selectContractTemplate = inject("selectContractTemplate");
// Типовой текст договора на языке: (lang) => пункты
const typicalContractPoints = inject("typicalContractPoints", null);
// Типовой текст в нужном режиме: (lang, free) => пункты или одно окно
const freshContractText = inject("freshContractText");

const hasTemplates = computed(() => myContractTemplates.value.length > 0 || Boolean(docData.value.contract_template.id));

// pointItem регистрирует в itemRefs свои элементы для прокрутки к новым пунктам
const itemRefs = ref({});
provide("itemRefs", itemRefs);

// Сервер не принял текст договора (пустой пункт) — пустые пункты подсвечиваются в карточках
provide("pointErrors", computed(() => Boolean(errors.value?.["contract_points"])));

/* ---------- Подписанный договор: текст как в PDF ---------- */

// Старые договоры: суммы были полями, в тексте — метки {prepayment} и {award}.
// Подставляем их, только если сумма сохранена (в новых договорах меток нет)
const fillTokens = (points) => {
  const data = docData.value.contract_data || {};
  const lang = docData.value.contract_lang;

  return (points || []).map((point) => {
    let content = String(point.content || "");

    for (const key of ["prepayment", "award"]) {
      if (data[key]) content = content.replaceAll(`{${key}}`, amountForContract(data[key], lang));
    }

    return { ...point, content, children: fillTokens(point.children) };
  });
};

const filledPoints = computed(() => fillTokens(contractPoints.value));
const signedHtml = computed(() => sanitize(filledPoints.value[0]?.content || ""));

/* ---------- Режим текста: по пунктам или одним окном ---------- */

const freshText = (free) => freshContractText(docData.value.contract_lang, free);

// Тексты, которые не правили: типовой и выбранный шаблон
const knownTexts = () => [
  freshText(false),
  freshText(true),
  ...(selectedTemplate.value?.data ? [selectedTemplate.value.data] : []),
];

/* ---------- Сворачивание разделов (оглавление — pointsOutline) ---------- */

const collapsedPoints = ref(new Set());

provide("pointCollapse", {
  collapsed: collapsedPoints,
  toggle: (id) => {
    const next = new Set(collapsedPoints.value);
    next.has(id) ? next.delete(id) : next.add(id);
    collapsedPoints.value = next;
  },
});

/* ---------- Шаблон: переименование, удаление, режим сохранения ---------- */


const selectedTemplate = computed(
  () =>
    myContractTemplates.value.find((tpl) => tpl.template_id === docData.value.contract_template.id) ||
    null,
);

// none — не сохранять; changes — изменения в выбранном; new — как новый шаблон
const saveMode = computed({
  get: () => {
    const template = docData.value.contract_template;
    if (!template.save) return "none";
    return template.as_new ? "new" : "changes";
  },
  set: (mode) => {
    const template = docData.value.contract_template;
    template.save = mode !== "none";
    template.as_new = mode === "new";

    // Новому шаблону — название «… (копия)», изменениям — название выбранного
    template.name =
      mode === "new"
        ? `${selectedTemplate.value?.template_name || ""} (${t("pages.documents.contract.custom_template.copy_suffix")})`.trim()
        : selectedTemplate.value?.template_name || null;
  },
});

const saveModes = computed(() => [
  { value: "none", label: t("pages.documents.contract.custom_template.save_none") },
  { value: "changes", label: `${t("pages.documents.contract.custom_template.save_changes")} «${selectedTemplate.value?.template_name || ""}»` },
  { value: "new", label: t("pages.documents.contract.custom_template.save_as_new") },
]);

// Переименовали выбранный шаблон — название для «Сохранить изменения» тоже обновляем
const onTemplateRenamed = (name) => {
  if (saveMode.value === "changes" || !docData.value.contract_template.save) {
    docData.value.contract_template.name = name;
  }
};

// Удалили шаблон — текст договора остаётся, он просто больше не связан с шаблоном
const onTemplateDeleted = (templateId) => {
  myContractTemplates.value = myContractTemplates.value.filter(
    (tpl) => tpl.template_id !== templateId,
  );

  Object.assign(docData.value.contract_template, { id: null, save: false, as_new: false, name: null });
};

const onSelectTemplate = (value) => {
  const templateId = value ? Number(value) : null;
  docData.value.contract_template.id = templateId;

  // Подставляем название, чтобы «Сохранить изменения в шаблоне» не требовало вводить его заново
  const template = myContractTemplates.value.find(
    (t) => t.template_id === templateId,
  );
  docData.value.contract_template.name = template?.template_name || null;
  docData.value.contract_template.as_new = false;

  // Договор составляется на языке выбранного шаблона
  if (template?.lang) {
    docData.value.contract_lang = template.lang;
  }

  selectContractTemplate(templateId);
};

/* ---------- Отмена замены текста ---------- */

// Состояние до замены текста: язык, шаблон и пункты
// Снимок не меняется и не отображается (кроме сообщения) — глубокая реактивность не нужна
const undoState = shallowRef(null);

// Без копии: замена текста (шаблон, язык, типовой) присваивает новый массив пунктов,
// а прежний больше никто не меняет — он и есть снимок для «Вернуть»
const takeSnapshot = () => ({
  lang: docData.value.contract_lang,
  template: { ...docData.value.contract_template },
  points: contractPoints.value,
});

// Предлагаем вернуть текст, только если было что терять
// Что именно произошло: каким текстом заменён договор и сменился ли язык
const describeReplacement = (snapshot) => {
  const lang = docData.value.contract_lang;
  const langName = documentLangs.find((item) => item.code === lang)?.name || lang;
  const template = myContractTemplates.value.find(
    (tpl) => tpl.template_id === docData.value.contract_template.id,
  );

  const parts = [
    template
      ? t("pages.documents.contract.replaced_template", { name: template.template_name })
      : t("pages.documents.contract.replaced_typical", { lang: langName }),
  ];

  // Язык переключился сам — вслед за выбранным шаблоном
  if (template && snapshot.lang !== lang) {
    parts.push(t("pages.documents.contract.lang_switched", { lang: langName }));
  }

  return parts.join(" ");
};

const offerUndo = (snapshot) => {
  undoState.value = hasText(snapshot.points)
    ? { ...snapshot, message: describeReplacement(snapshot) }
    : null;
};

const undoReplace = async () => {
  const snapshot = undoState.value;
  if (!snapshot) return;

  undoState.value = null;
  docData.value.contract_lang = snapshot.lang;
  Object.assign(docData.value.contract_template, snapshot.template);

  // Редакторы пунктов сами подхватывают прежний текст — пустой список не нужен
  contractPoints.value = snapshot.points;
};

// Выбор пользователя в списках: заменяем текст и даём возможность вернуть прежний
const onUserSelectTemplate = (value) => {
  const snapshot = takeSnapshot();
  onSelectTemplate(value);
  offerUndo(snapshot);
};

const onUserSelectLang = (lang) => {
  const snapshot = takeSnapshot();

  if (onSelectLang(lang)) {
    offerUndo(snapshot);
  }
};

// Смена языка договора: шапка, подписи и суммы прописью в PDF будут на нём.
// Если выбран шаблон на другом языке — берём шаблон с тем же названием на новом
// языке, а если такого нет — сбрасываем шаблон и подставляем типовой текст.
const onSelectLang = (lang) => {
  const templateId = docData.value.contract_template.id;

  // Свой текст одним окном (вставили готовый договор) при смене языка остаётся:
  // меняется только язык шапки и подписей
  const ownText =
    !templateId &&
    isFreeText(contractPoints.value) &&
    hasText(contractPoints.value) &&
    !sameText(contractPoints.value, freshText(true));

  docData.value.contract_lang = lang;

  if (ownText) return false;

  const current = myContractTemplates.value.find(
    (t) => t.template_id === templateId,
  );

  // Шаблон уже на этом языке (или шаблоны ещё не загружены) — текст не трогаем
  if (templateId && (!current || current.lang === lang)) return false;

  const twin =
    current &&
    myContractTemplates.value.find(
      (t) => t.lang === lang && t.template_name === current.template_name,
    );

  if (templateId && !twin) {
    // Иначе «Сохранить изменения в шаблоне» превратилось бы в создание нового без названия
    docData.value.contract_template.save = false;
  }

  onSelectTemplate(twin ? twin.template_id : null);

  // Текст заменён
  return true;
};

// Вернуть типовой текст на языке договора (например, после удаления всех пунктов)
const insertTypical = () => {
  const snapshot = takeSnapshot();
  contractPoints.value = typicalContractPoints(docData.value.contract_lang);
  offerUndo(snapshot);
};

/* ---------- Название шаблона ---------- */

const templateNameInput = ref(null);

// Отметили «Сохранить шаблон» — курсор сразу в поле названия
const focusTemplateName = async () => {
  if (!docData.value.contract_template.save) return;
  await nextTick();
  templateNameInput.value?.focus();
};

const templateNameError = computed(() => errors.value?.["contract_template.name"]?.[0] || null);

// Начали вводить название — прежняя ошибка «Укажите название» больше не актуальна
watch(
  () => docData.value.contract_template.name,
  () => {
    if (errors.value?.["contract_template.name"]) delete errors.value["contract_template.name"];
  },
);

const addFirstPoint = () => {
  contractPoints.value.push(createPoint());
};

onMounted(async () => {
  // Подписанный договор не редактируется — шаблоны не нужны
  if (contractLocked.value) return;

  await getMyContractTemplates();

  // При редактировании договора, основанного на шаблоне, подставляем его название
  const template = docData.value.contract_template;
  if (template.id && !template.name) {
    template.name =
      myContractTemplates.value.find((t) => t.template_id === template.id)
        ?.template_name || null;
  }
});
</script>
