<template>
  <div class="col-span-12">
    <div
      v-if="myTemplates.length"
      class="form-group-border select active label-active"
    >
      <i class="ph ph-file-text"></i>
      <select v-model="docData.custom_template.id" @change="selectTemplate()">
        <option disabled selected :value="null">
          {{ $t("pages.documents.agreement.custom_template.select") }}
        </option>

        <option
          v-for="option in myTemplates"
          :key="option.template_id"
          :value="option.template_id"
        >
          {{ templateLabel(option) }}
        </option>
      </select>
      <label
        :class="{
          'label-error': errors['custom_template.id'],
        }"
      >
        {{
          errors["custom_template.id"]?.[0]
            ? $t("pages.documents.agreement.custom_template.select")
            : $t("template")
        }}
      </label>
    </div>

    <div
      v-else-if="
        myTemplates.length === 0 && docData.custom_template.new === false
      "
      class="card p-6"
    >
      <div class="flex flex-col items-center gap-2">
        <div class="text-center select-none">
          <p class="mb-0">
            <b>{{
              $t("pages.documents.agreement.custom_template.empty.title")
            }}</b>
          </p>
          <p
            class="mb-0"
            :class="errors['custom_template.id'] ? 'text-danger' : ''"
          >
            {{
              $t("pages.documents.agreement.custom_template.empty.description")
            }}
          </p>
        </div>

        <button class="btn btn-success" type="button" @click="addTemplate()">
          <i class="ph ph-plus"></i>
          {{ $t("pages.documents.agreement.custom_template.add") }}
        </button>
      </div>
    </div>
  </div>

  <!-- Выбранный шаблон: переименовать или удалить -->
  <div v-if="selectedTemplate" class="col-span-12">
    <templateActions
      :template="selectedTemplate"
      endpoint="/agreement/agreement_templates"
      i18n-prefix="pages.documents.agreement.custom_template"
      @renamed="onTemplateRenamed"
      @deleted="onTemplateDeleted"
    />
  </div>

  <template
    v-if="docData.custom_template.id || docData.custom_template.new === true"
  >
    <stepName :num="2" :title="$t('pages.documents.agreement.form')" />

    <textModeSwitch
      :points="points"
      :lang="docData.agreement_lang"
      :fresh="freshText"
      :sources="knownTexts"
      @replace="points = $event"
    />

    <previewAgreement open />

    <!-- Ошибка текста: нет пунктов или пустой пункт («Пункт 1.1 соглашения пустой…») -->
    <div v-if="errors['points']" class="col-span-12">
      <p class="text-danger mb-0" role="alert">
        <i class="ph ph-warning-circle mr-1" aria-hidden="true"></i>
        {{ errors["points"][0] }}
      </p>
    </div>

    <div class="col-span-12" v-if="points.length">
      <div class="custom-grid">
        <div class="col-span-12">
          <freeTextEditor
            v-if="isFreeText(points)"
            :node="points[0]"
            doctype="agreement"
            :invalid="Boolean(errors['points'])"
          />
          <template v-else>
            <pointRemovedBar />
            <textEditorToolbar />
            <TransitionGroup
              tag="ul"
              name="point"
              class="list-group nowrap"
            >
              <pointItem
                v-for="(point, i) in points"
                :key="point.point_id"
                :node="point"
                :index="i"
                :parentList="points"
              />
            </TransitionGroup>
          </template>
        </div>

        <!-- Соглашение по шаблону: не сохранять / сохранить изменения в нём / сохранить как новый -->
        <div v-if="selectedTemplate" class="col-span-12">
          <div
            class="flex flex-col gap-2"
            role="radiogroup"
            :aria-label="$t('pages.documents.agreement.custom_template.save_section')"
          >
            <label v-for="option in saveModes" :key="option.value" class="custom-radio">
              <input v-model="saveMode" type="radio" :name="`${uid}-save-mode`" :value="option.value" />
              <span>{{ option.label }}</span>
            </label>
          </div>
        </div>

        <!-- Новый текст без шаблона: сохранить ли его шаблоном -->
        <div v-else class="col-span-12">
          <label class="custom-checkbox">
            <input type="checkbox" v-model="docData.custom_template.save" />
            <span>{{ $t("pages.documents.agreement.custom_template.save") }}</span>
          </label>
        </div>

        <div v-if="docData.custom_template.save === true" class="col-span-12">
          <div class="form-group-border active">
            <i class="ph ph-file-text"></i>
            <input
              v-model="docData.custom_template.name"
              type="text"
              placeholder=" "
            />
            <label
              :class="{
                'label-error': errors['custom_template.name'],
              }"
            >
              {{
                errors["custom_template.name"]
                  ? errors["custom_template.name"][0]
                  : $t("pages.documents.agreement.custom_template.name")
              }}
            </label>
          </div>
        </div>
      </div>
    </div>
  </template>
</template>

<script setup>
import { computed, inject, onBeforeUnmount, onMounted } from "vue";
import pointItem from "../pointItem.vue";
import pointRemovedBar from "../pointRemovedBar.vue";
import textModeSwitch from "../textModeSwitch.vue";
import freeTextEditor from "../freeTextEditor.vue";
import { isFreeText } from "../../../utils/freeText";
import stepName from "../../ui/stepName.vue";
import previewAgreement from "../previewAgreement.vue";
import templateActions from "../templateActions.vue";
import textEditorToolbar from "../../ui/textEditorToolbar.vue";
import { templateLabel } from "../../../utils/documentLangs";
import { uniqueId } from "../../../utils/uniqueId";

const props = defineProps({
  errors: {
    type: Object,
    required: true,
  },
  // Мастер передаёт ref с режимом ("create" | "edit"): toRefs вернёт его же, mode.value — строка
  mode: {
    type: [String, Object],
    required: true,
  },
  docData: {
    type: Object,
    required: true,
  },
});

const { errors, mode, docData } = toRefs(props);

const points = inject("points", ref([]));
// Чистый текст режима: (lang, free) => типовые пункты или пустое окно
const freshAgreementText = inject("freshAgreementText");
const myTemplates = inject("myTemplates");
const selectTemplate = inject("selectTemplate");
const getMyAgreementTemplates = inject("getMyAgreementTemplates");

const { t } = useI18n();
const uid = uniqueId("agreement-template");

const itemRefs = ref({});

provide("itemRefs", itemRefs);
// Сервер не принял текст (пустой пункт) — пустые пункты подсвечиваются в карточках
provide("pointErrors", computed(() => Boolean(errors.value?.["points"])));

const freshText = (free) => freshAgreementText(docData.value.agreement_lang, free);

// Тексты, которые не правили: их можно заменить без вопроса
const knownTexts = () => [
  freshText(false),
  ...(selectedTemplate.value?.data ? [selectedTemplate.value.data] : []),
];

const addTemplate = () => {
  Object.assign(docData.value.custom_template, { id: null, new: true, save: true, as_new: false, name: null });
};

const selectedTemplate = computed(
  () => myTemplates.value.find((tpl) => tpl.template_id === docData.value.custom_template.id) || null,
);

// none — не сохранять; changes — изменения в выбранном; new — как новый шаблон
const saveMode = computed({
  get: () => {
    const template = docData.value.custom_template;
    if (!template.save) return "none";
    return template.as_new ? "new" : "changes";
  },
  set: (mode) => {
    const template = docData.value.custom_template;
    template.save = mode !== "none";
    template.as_new = mode === "new";

    // Новому шаблону — название «… (копия)», изменениям — название выбранного
    template.name =
      mode === "new"
        ? `${selectedTemplate.value?.template_name || ""} (${t("pages.documents.agreement.custom_template.copy_suffix")})`.trim()
        : selectedTemplate.value?.template_name || null;
  },
});

const saveModes = computed(() => [
  { value: "none", label: t("pages.documents.agreement.custom_template.save_none") },
  {
    value: "changes",
    label: `${t("pages.documents.agreement.custom_template.save_changes")} «${selectedTemplate.value?.template_name || ""}»`,
  },
  { value: "new", label: t("pages.documents.agreement.custom_template.save_as_new") },
]);

// Переименовали выбранный шаблон — название для «Сохранить изменения» тоже обновляем
const onTemplateRenamed = (name) => {
  if (saveMode.value !== "new") {
    docData.value.custom_template.name = name;
  }
};

// Удалили шаблон — текст соглашения остаётся, но уже не связан с шаблоном:
// его можно сохранить новым шаблоном или отправить без шаблона
const onTemplateDeleted = (templateId) => {
  myTemplates.value = myTemplates.value.filter((tpl) => tpl.template_id !== templateId);
  Object.assign(docData.value.custom_template, { id: null, new: true, save: false, as_new: false, name: null });
};

onMounted(() => {
  getMyAgreementTemplates();
});

onBeforeUnmount(() => {
  docData.value.custom_template.id = null;
});
</script>
