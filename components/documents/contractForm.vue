<template>
  <div class="custom-grid">
    <!-- Название шага уже есть в индикаторе мастера — отдельный заголовок не нужен -->

    <!-- Договор уже подписан: он сохраняется без изменений, редактировать нечего -->
    <template v-if="contractLocked">
      <div class="col-span-12">
        <alert :className="'light'">
          <div class="flex flex-col items-center gap-2 py-2">
            <i class="pi pi-lock text-3xl text-corp"></i>
            <p class="font-semibold mb-0">
              {{ $t("pages.documents.contract.locked.title") }}
            </p>
            <p class="text-sm mb-0">
              {{ $t("pages.documents.contract.locked.description") }}
            </p>
          </div>
        </alert>
      </div>

      <div v-for="amount in amounts" :key="amount.key" class="col-span-12 sm:col-span-6">
        <div class="amount-summary">
          <span class="amount-summary-label">
            <i class="pi pi-lock" aria-hidden="true"></i>
            {{ amount.label }}
          </span>
          <span class="amount-summary-value">{{ formatTenge(docData.contract_data[amount.key]) }}</span>
          <span class="amount-summary-words">
            {{ amountForContract(docData.contract_data[amount.key], docData.contract_lang) }}
          </span>
        </div>
      </div>

      <!-- Текст подписанного договора — только для чтения, с подставленными суммами, как в PDF -->
      <div v-if="contractPoints.length" class="col-span-12">
        <details class="signed-text" open>
          <summary>
            <i class="pi pi-file" aria-hidden="true"></i>
            {{ $t("pages.documents.contract.signed_text") }}
          </summary>
          <pointsView :points="filledPoints" />
        </details>
      </div>
    </template>

    <template v-else>
    <!-- 1. Суммы -->
    <stepName :num="1" :title="$t('pages.documents.contract.cost')" />

    <div v-for="amount in amounts" :key="amount.key" class="col-span-12 lg:col-span-6">
      <div class="form-group-border active amount-input">
        <i class="pi pi-money-bill" aria-hidden="true"></i>
        <input
          :id="`${uid}-${amount.key}`"
          v-model="amount.model.value"
          v-digits-only
          inputmode="numeric"
          autocomplete="off"
          :maxlength="AMOUNT_INPUT_MAXLENGTH"
          placeholder=" "
          :aria-invalid="getError(amount.key) ? 'true' : null"
          :aria-describedby="`${uid}-${amount.key}-hint`"
        />
        <label :for="`${uid}-${amount.key}`" :class="{ 'label-error': getError(amount.key) }">
          {{ getError(amount.key) || amount.label }}
        </label>
        <span class="amount-input-currency" aria-hidden="true">₸</span>
      </div>
      <div :id="`${uid}-${amount.key}-hint`" class="amount-hint">
        <p class="mb-0">{{ amount.hint }}</p>
        <!-- Как сумма будет записана в договоре — на языке договора, как в PDF -->
        <p v-if="docData.contract_data[amount.key]" class="amount-hint-words mb-0">
          {{ $t("pages.documents.contract.in_contract") }}:
          <b>{{ amountForContract(docData.contract_data[amount.key], docData.contract_lang) }}</b>
        </p>
      </div>
    </div>

    <!-- 2. Текст договора -->
    <stepName :num="2" :title="$t('pages.documents.contract.text')" />

    <div class="col-span-12 lg:col-span-4">
      <div class="form-group-border select active label-active">
        <i class="pi pi-language"></i>
        <select
          :value="docData.contract_lang"
          @change="onUserSelectLang($event.target.value)"
        >
          <option v-for="lang in documentLangs" :key="lang.code" :value="lang.code">
            {{ lang.name }}
          </option>
        </select>
        <label>{{ $t("pages.documents.contract.language") }}</label>
      </div>
    </div>

    <div class="col-span-12 lg:col-span-8">
      <div class="form-group-border select active label-active">
        <i class="pi pi-file"></i>
        <select
          :value="docData.contract_template.id ?? ''"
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
        <label>{{
          $t("pages.documents.contract.custom_template.select")
        }}</label>
      </div>
    </div>

    <!-- Как язык и основа договора влияют друг на друга -->
    <div class="col-span-12 -mt-2">
      <p class="field-hint">
        <i class="pi pi-info-circle" aria-hidden="true"></i>
        {{ $t("pages.documents.contract.language_hint") }}
      </p>
    </div>

    <!-- Выбранный шаблон: переименовать или удалить -->
    <div v-if="selectedTemplate" class="col-span-12">
      <div class="template-actions">
        <!-- Переименование -->
        <template v-if="templateAction === 'rename'">
          <div class="form-group-border active flex-1 min-w-[14rem]">
            <i class="pi pi-pencil" aria-hidden="true"></i>
            <input
              :id="`${uid}-rename`"
              ref="renameInput"
              v-model="renameValue"
              type="text"
              placeholder=" "
              :aria-invalid="renameError ? 'true' : null"
              @keydown.enter.prevent="renameTemplate"
              @keydown.esc.prevent="templateAction = null"
            />
            <label :for="`${uid}-rename`" :class="{ 'label-error': renameError }">
              {{ renameError || $t("pages.documents.contract.custom_template.name") }}
            </label>
          </div>
          <button type="button" class="btn btn-primary btn-sm" :disabled="templatePending" @click="renameTemplate">
            <i class="pi pi-check"></i>
            {{ $t("save") }}
          </button>
          <button type="button" class="btn btn-light btn-sm" @click="templateAction = null">
            {{ $t("cancel") }}
          </button>
        </template>

        <!-- Подтверждение удаления -->
        <template v-else-if="templateAction === 'delete'">
          <p class="template-actions-text text-danger" role="alert">
            <i class="pi pi-exclamation-triangle mr-1" aria-hidden="true"></i>
            {{ $t("pages.documents.contract.custom_template.delete_confirm", { name: selectedTemplate.template_name }) }}
          </p>
          <button type="button" class="btn btn-danger btn-sm" :disabled="templatePending" @click="deleteTemplate">
            <i class="pi pi-trash"></i>
            {{ $t("delete") }}
          </button>
          <button type="button" class="btn btn-light btn-sm" @click="templateAction = null">
            {{ $t("cancel") }}
          </button>
        </template>

        <template v-else>
          <p class="template-actions-text">
            <i class="pi pi-file text-corp mr-1" aria-hidden="true"></i>
            <b>{{ selectedTemplate.template_name }}</b>
          </p>
          <button type="button" class="btn btn-light btn-sm" @click="startRename">
            <i class="pi pi-pencil"></i>
            {{ $t("pages.documents.contract.custom_template.rename") }}
          </button>
          <button type="button" class="btn btn-outline-danger btn-sm" @click="templateAction = 'delete'">
            <i class="pi pi-trash"></i>
            {{ $t("pages.documents.contract.custom_template.delete") }}
          </button>
        </template>
      </div>
    </div>

    <!-- Текст только что заменён (язык или основа договора) — прежний можно вернуть -->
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

    <div class="col-span-12">
      <alert :className="'light'">
        <p class="mb-0 text-sm text-left">
          <i class="pi pi-info-circle mr-1"></i>
          {{
            $t("pages.documents.contract.placeholders_hint", {
              prepayment: "{prepayment}",
              award: "{award}",
            })
          }}
        </p>
      </alert>
    </div>

    <!-- Шапка договора: стороны и медиатор, как в PDF -->
    <div
      v-if="contractPreviewDocument"
      class="col-span-12"
      v-html="sanitize(contractPreviewDocument)"
    ></div>

    <!-- Метки сумм: нет нужной — сумма не попадёт в договор; незнакомая — вероятно, опечатка -->
    <div v-if="tokenWarnings.length" class="col-span-12">
      <alert :className="'light'">
        <ul class="token-warnings" role="status">
          <li v-for="warning in tokenWarnings" :key="warning">
            <i class="pi pi-exclamation-triangle text-warning" aria-hidden="true"></i>
            <span>{{ warning }}</span>
          </li>
        </ul>
      </alert>
    </div>

    <!-- Нет пунктов — свой текст; иначе текст сервера (например, «Пункт 2.1 договора пустой») -->
    <div v-if="errors['contract_points']" class="col-span-12">
      <p class="text-danger mb-0" role="alert">
        <i class="pi pi-exclamation-circle mr-1" aria-hidden="true"></i>
        {{
          contractPoints.length
            ? errors["contract_points"][0]
            : $t("pages.documents.contract.points_required")
        }}
      </p>
    </div>

    <div class="col-span-12">
      <template v-if="contractPoints.length">
        <!-- Оглавление: переход к разделу; свернуть / развернуть все -->
        <nav v-if="sections.length > 1" class="points-outline" :aria-label="$t('content')">
          <span class="points-outline-title">{{ $t("content") }}</span>
          <div class="points-outline-items">
            <button
              v-for="section in sections"
              :key="section.id"
              type="button"
              class="points-outline-item"
              :title="section.title"
              @click="goToSection(section.id)"
            >
              <b>{{ section.num }}.</b> {{ section.title }}
            </button>
          </div>
          <div class="points-outline-actions">
            <button type="button" class="btn btn-light btn-sm" @click="collapseAll">
              <i class="pi pi-angle-double-up"></i>
              {{ $t("pages.documents.point.collapse_all") }}
            </button>
            <button type="button" class="btn btn-light btn-sm" @click="expandAll">
              <i class="pi pi-angle-double-down"></i>
              {{ $t("pages.documents.point.expand_all") }}
            </button>
          </div>
        </nav>

        <textEditorToolbar :tokens="contractTokens" />
        <TransitionGroup
          tag="ul"
          class="list-group nowrap"
          :move="{ transition: { duration: 0.3 } }"
        >
          <pointItem
            v-for="(point, i) in contractPoints"
            :key="point.point_id"
            :node="point"
            :index="i"
            :parentList="contractPoints"
            :path="[i]"
          />
        </TransitionGroup>
      </template>

      <button v-else type="button" class="btn btn-light" @click="addFirstPoint">
        <i class="pi pi-plus"></i>
        {{ $t("pages.documents.point.add") }}
      </button>
    </div>

    <!-- 3. Сохранение как шаблон — отдельный раздел, а не часть текста -->
    <stepName :num="3" :title="$t('pages.documents.contract.template_section')" />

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
        <input type="checkbox" v-model="docData.contract_template.save" />
        <span>{{ $t("pages.documents.contract.custom_template.save") }}</span>
      </label>
    </div>

    <div v-if="docData.contract_template.save === true" class="col-span-12">
      <div class="form-group-border active">
        <i class="pi pi-file"></i>
        <input
          v-model="docData.contract_template.name"
          type="text"
          placeholder=" "
        />
        <label :class="{ 'label-error': errors['contract_template.name'] }">
          {{
            errors["contract_template.name"]?.[0] ||
            $t("pages.documents.contract.custom_template.name")
          }}
        </label>
      </div>
    </div>
    </template>
  </div>
</template>

<script setup>
import { computed, inject, nextTick, onMounted, provide, ref, watch } from "vue";
import pointItem from "./pointItem.vue";
import stepName from "../ui/stepName.vue";
import alert from "../ui/alert.vue";
import textEditorToolbar from "../ui/textEditorToolbar.vue";
import { documentLangs, templateLabel } from "../../utils/documentLangs";
import { sanitize } from "../../utils/sanitize";
import { amountForContract, MAX_AMOUNT_DIGITS } from "../../utils/amountInWords";
import pointsView from "./pointsView.vue";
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
  mode: {
    type: String,
    required: false,
  },
});

const { errors, docData } = toRefs(props);
const { t } = useI18n();

const { getError } = useAgreementFormErrors(errors, "contract_data");

const prePayment = useNumberMask(docData.value.contract_data, "prepayment");
const award = useNumberMask(docData.value.contract_data, "award");

const uid = uniqueId("contract");

// 12 цифр и пробелы между разрядами
const AMOUNT_INPUT_MAXLENGTH = MAX_AMOUNT_DIGITS + Math.floor((MAX_AMOUNT_DIGITS - 1) / 3);

const amounts = computed(() => [
  {
    key: "prepayment",
    model: prePayment,
    label: t("pages.documents.contract.prepayment"),
    hint: t("pages.documents.contract.prepayment_hint"),
  },
  {
    key: "award",
    model: award,
    label: t("pages.documents.contract.award"),
    hint: t("pages.documents.contract.award_hint"),
  },
]);

// «50 000 ₸»
const formatTenge = (value) => {
  const digits = String(value ?? "").replace(/\D/g, "") || "0";

  return `${digits.replace(/\B(?=(\d{3})+(?!\d))/g, " ")} ₸`;
};

const contractLocked = inject("contractLocked", ref(false));
const contractPoints = inject("contractPoints");
const contractPreviewDocument = inject("contractPreviewDocument", ref(""));
const myContractTemplates = inject("myContractTemplates");
const getMyContractTemplates = inject("getMyContractTemplates");
const selectContractTemplate = inject("selectContractTemplate");

// pointItem регистрирует в itemRefs свои элементы для прокрутки к новым пунктам
const itemRefs = ref({});
provide("itemRefs", itemRefs);

/* ---------- Подписанный договор: текст с подставленными суммами ---------- */

const fillTokens = (points) =>
  (points || []).map((point) => ({
    ...point,
    content: String(point.content || "")
      .replaceAll("{prepayment}", amountForContract(docData.value.contract_data.prepayment, docData.value.contract_lang))
      .replaceAll("{award}", amountForContract(docData.value.contract_data.award, docData.value.contract_lang)),
    children: fillTokens(point.children),
  }));

const filledPoints = computed(() => fillTokens(contractPoints.value));

/* ---------- Оглавление и сворачивание разделов ---------- */

const collapsedPoints = ref(new Set());

provide("pointCollapse", {
  collapsed: collapsedPoints,
  toggle: (id) => {
    const next = new Set(collapsedPoints.value);
    next.has(id) ? next.delete(id) : next.add(id);
    collapsedPoints.value = next;
  },
});

const plainText = (html) =>
  String(html || "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();

// Разделы — пункты верхнего уровня
const sections = computed(() =>
  contractPoints.value.map((point, index) => ({
    id: point.point_id,
    num: index + 1,
    title: plainText(point.content) || "…",
  })),
);

const collapseAll = () => {
  collapsedPoints.value = new Set(
    contractPoints.value.filter((point) => point.children?.length).map((point) => point.point_id),
  );
};

const expandAll = () => {
  collapsedPoints.value = new Set();
};

const goToSection = async (id) => {
  if (collapsedPoints.value.has(id)) {
    const next = new Set(collapsedPoints.value);
    next.delete(id);
    collapsedPoints.value = next;
    await nextTick();
  }

  itemRefs.value[id]?.scrollIntoView({ behavior: "smooth", block: "start" });
};

/* ---------- Шаблон: переименование, удаление, режим сохранения ---------- */

const { $axiosPlugin } = useNuxtApp();
const toast = useToast();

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

const templateAction = ref(null);
const templatePending = ref(false);
const renameValue = ref("");
const renameError = ref(null);
const renameInput = ref(null);

// Другой шаблон — закрываем начатое переименование или удаление
watch(
  () => docData.value.contract_template.id,
  () => {
    templateAction.value = null;
  },
);

const startRename = async () => {
  renameValue.value = selectedTemplate.value?.template_name || "";
  renameError.value = null;
  templateAction.value = "rename";
  await nextTick();
  renameInput.value?.focus();
};

const apiErrorText = (err) =>
  err?.response?.data?.message || err?.response?.data?.name?.[0] || t("an_error_occurred");

const renameTemplate = async () => {
  const template = selectedTemplate.value;
  if (!template || templatePending.value) return;

  templatePending.value = true;
  renameError.value = null;

  try {
    const res = await $axiosPlugin.post(
      `/agreement/contract_templates/${template.template_id}/rename`,
      { name: renameValue.value },
    );

    template.template_name = res.data.template_name;

    // Название для «Сохранить изменения» тоже обновляем
    if (saveMode.value === "changes" || !docData.value.contract_template.save) {
      docData.value.contract_template.name = res.data.template_name;
    }

    templateAction.value = null;
    toast.success({ title: t("pages.documents.contract.custom_template.renamed") });
  } catch (err) {
    if (err?.response?.status === 422) {
      renameError.value = err.response.data.name?.[0] || t("an_error_occurred");
    } else {
      toast.error({ title: t("an_error_occurred"), message: apiErrorText(err) });
    }
  } finally {
    templatePending.value = false;
  }
};

const deleteTemplate = async () => {
  const template = selectedTemplate.value;
  if (!template || templatePending.value) return;

  templatePending.value = true;

  try {
    await $axiosPlugin.post(`/agreement/contract_templates/${template.template_id}/delete`);

    myContractTemplates.value = myContractTemplates.value.filter(
      (tpl) => tpl.template_id !== template.template_id,
    );

    // Текст договора остаётся — он просто больше не связан с шаблоном
    Object.assign(docData.value.contract_template, { id: null, save: false, as_new: false, name: null });
    templateAction.value = null;
    toast.success({ title: t("pages.documents.contract.custom_template.deleted") });
  } catch (err) {
    toast.error({ title: t("an_error_occurred"), message: apiErrorText(err) });
  } finally {
    templatePending.value = false;
  }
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
const undoState = ref(null);

const clonePlain = (value) => JSON.parse(JSON.stringify(value ?? null));

const hasText = (points) =>
  (points || []).some(
    (point) => String(point.content || "").replace(/<[^>]*>|&nbsp;|\s/g, "") !== "" || hasText(point.children),
  );

const takeSnapshot = () => ({
  lang: docData.value.contract_lang,
  template: { ...docData.value.contract_template },
  points: clonePlain(contractPoints.value),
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

  // Сбрасываем и ждём один рендер, чтобы редакторы пунктов перемонтировались с прежним текстом
  contractPoints.value = [];
  await nextTick();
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

/* ---------- Метки сумм в тексте ---------- */

const contractTokens = computed(() => [
  { token: "{prepayment}", label: t("pages.documents.contract.prepayment"), title: t("pages.documents.contract.insert_token") },
  { token: "{award}", label: t("pages.documents.contract.award"), title: t("pages.documents.contract.insert_token") },
]);

const collectContent = (points) =>
  (points || []).flatMap((point) => [String(point.content || ""), ...collectContent(point.children)]);

const contractText = computed(() => collectContent(contractPoints.value).join(" "));

const tokenWarnings = computed(() => {
  if (!contractPoints.value.length) return [];

  const text = contractText.value;
  const known = contractTokens.value.map((item) => item.token);

  const missing = contractTokens.value
    .filter((item) => !text.includes(item.token))
    .map((item) => t("pages.documents.contract.token_missing", { token: item.token, name: item.label }));

  const unknown = [...new Set(text.match(/\{[^{}<>\s]{1,40}\}/g) || [])]
    .filter((token) => !known.includes(token))
    .map((token) => t("pages.documents.contract.token_unknown", { token }));

  return [...missing, ...unknown];
});

// Смена языка договора: шапка, подписи и суммы прописью в PDF будут на нём.
// Если выбран шаблон на другом языке — берём шаблон с тем же названием на новом
// языке, а если такого нет — сбрасываем шаблон и подставляем типовой текст.
const onSelectLang = (lang) => {
  docData.value.contract_lang = lang;

  const templateId = docData.value.contract_template.id;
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

const addFirstPoint = () => {
  contractPoints.value.push({
    point_id: Date.now(),
    content: "",
    children: [],
  });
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
