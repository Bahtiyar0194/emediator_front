<template>
  <stepName :num="2" :title="$t('pages.documents.agreement.form')" />
  <previewAgreement open />

  <!-- Ошибка текста: нет пунктов или пустой пункт («Пункт 1.1 соглашения пустой…») -->
  <div v-if="errors['points']" class="col-span-12">
    <p class="text-danger mb-0" role="alert">
      <i class="pi pi-exclamation-circle mr-1" aria-hidden="true"></i>
      {{ errors["points"][0] }}
    </p>
  </div>

  <div class="col-span-12" v-if="points.length">
    <div class="custom-grid">
      <div class="col-span-12">
        <pointRemovedBar />
        <textEditorToolbar />
        <TransitionGroup
          tag="ul"
          class="list-group nowrap"
          :move="{ transition: { duration: 0.3 } }"
        >
          <pointItem
            v-for="(point, i) in points"
            :key="point.point_id"
            :node="point"
            :index="i"
            :parentList="points"
            :path="[i]"
          />
        </TransitionGroup>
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
              <i class="pi pi-file"></i>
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

const itemRefs = ref({});

provide("itemRefs", itemRefs);
// Сервер не принял текст (пустой пункт) — пустые пункты подсвечиваются в карточках
provide("pointErrors", computed(() => Boolean(errors.value?.["points"])));
</script>
