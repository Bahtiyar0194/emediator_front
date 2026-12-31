<template>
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

      <div class="col-span-12">
        <div class="custom-grid">
          <div class="col-span-12">
            <label class="custom-checkbox">
              <input type="checkbox" v-model="docData.custom_template.save" />
              <span>{{
                $t("pages.documents.agreement.custom_template.save")
              }}</span>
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
    </div>
  </div>
</template>

<script setup>
import pointItem from "../pointItem.vue";
import pointRemovedBar from "../pointRemovedBar.vue";
import textModeSwitch from "../textModeSwitch.vue";
import freeTextEditor from "../freeTextEditor.vue";
import { isFreeText } from "../../../utils/freeText";
import stepName from "../../ui/stepName.vue";
import previewAgreement from "../previewAgreement.vue";
import textEditorToolbar from "../../ui/textEditorToolbar.vue";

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

const itemRefs = ref({});

provide("itemRefs", itemRefs);
// Сервер не принял текст (пустой пункт) — пустые пункты подсвечиваются в карточках
provide("pointErrors", computed(() => Boolean(errors.value?.["points"])));

const freshText = (free) => freshAgreementText(docData.value.agreement_lang, free);

// Тексты, которые не правили: их можно заменить без вопроса
const knownTexts = () => [
  freshText(false),
];
</script>
