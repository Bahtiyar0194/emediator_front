<template>
  <!-- Населённый пункт: уровни выпадающих списков (область → город/район → …) -->
  <div
    v-for="(level, levelIndex) in selections"
    :key="levelIndex"
    class="col-span-12"
    :class="selectColumnClass"
  >
    <div class="form-group-border select active label-active">
      <i class="pi pi-map-marker" aria-hidden="true"></i>
      <select
        :id="`${uid}-level-${levelIndex}`"
        v-model="level.selectedId"
        :aria-invalid="isLevelInvalid(levelIndex) ? 'true' : null"
        @change="onSelect(levelIndex)"
      >
        <option disabled value="">{{ $t("form.select_a_point") }}</option>
        <option
          v-for="option in level.options"
          :key="option.location_id"
          :value="option.location_id"
        >
          {{ option.location_name }}
        </option>
      </select>
      <label
        :for="`${uid}-level-${levelIndex}`"
        :class="{ 'label-error': isLevelInvalid(levelIndex) }"
      >
        {{ $t("form.select_a_point") }}
      </label>
    </div>
  </div>

  <!-- Посёлок — только для района -->
  <div v-if="props.location.is_district === true" class="col-span-12 sm:col-span-6 lg:col-span-3">
    <div class="form-group-border active">
      <i class="pi pi-map-marker" aria-hidden="true"></i>
      <input
        :id="`${uid}-village`"
        v-model="props.location.village"
        type="text"
        placeholder=" "
        :aria-invalid="hasError(key('village')) ? 'true' : null"
      />
      <label :for="`${uid}-village`" :class="{ 'label-error': hasError(key('village')) }">
        {{ errorText(key("village"), props.location.village, "form.village") || $t("form.village.title") }}
      </label>
    </div>
  </div>

  <div
    class="col-span-12"
    :class="props.location.is_district === true ? 'sm:col-span-6 lg:col-span-3' : 'lg:col-span-6'"
  >
    <div class="form-group-border active">
      <i class="pi pi-directions" aria-hidden="true"></i>
      <input
        :id="`${uid}-street`"
        v-model="props.location.street"
        type="text"
        placeholder=" "
        :aria-invalid="hasError(key('street')) ? 'true' : null"
      />
      <label :for="`${uid}-street`" :class="{ 'label-error': hasError(key('street')) }">
        {{ errorText(key("street"), props.location.street, "form.street") || $t("form.street.title") }}
      </label>
    </div>
  </div>

  <!-- Дом / здание -->
  <div class="col-span-6 lg:col-span-3">
    <div class="form-group-border active">
      <i class="pi" :class="isOffice ? 'pi-building' : 'pi-home'" aria-hidden="true"></i>
      <input
        :id="`${uid}-${buildingField}`"
        v-model="props.location[buildingField]"
        type="text"
        placeholder=" "
        :aria-invalid="hasError(key(buildingField)) ? 'true' : null"
      />
      <label
        :for="`${uid}-${buildingField}`"
        :class="{ 'label-error': hasError(key(buildingField)) }"
      >
        {{
          errorText(key(buildingField), props.location[buildingField], `form.${buildingField}`) ||
          $t(`form.${buildingField}.title`)
        }}
      </label>
    </div>
  </div>

  <!-- Квартира / кабинет: текст, чтобы можно было «12А», «3/1» -->
  <div class="col-span-6 lg:col-span-3">
    <div class="form-group-border active">
      <i class="pi pi-key" aria-hidden="true"></i>
      <input
        :id="`${uid}-${roomField}`"
        v-model="props.location[roomField]"
        type="text"
        placeholder=" "
      />
      <label :for="`${uid}-${roomField}`">{{ $t(`form.${roomField}`) }}</label>
    </div>
  </div>
</template>

<script setup>
import { computed, toRef, watch } from "vue";
import { useLocationSelect } from "../../composables/useLocationSelect";
import { useFieldError } from "../../composables/useFieldError";
import { uniqueId } from "../../utils/uniqueId";

/**
 * Поля адреса: населённый пункт (выпадающие списки), посёлок, улица,
 * дом и квартира (kind="home") или здание и кабинет (kind="office").
 * Рендерит ячейки сетки custom-grid — оборачивать в неё должен родитель.
 */
const props = defineProps({
  // Дерево населённых пунктов
  locations: {
    type: [Array, Object],
    required: true,
  },
  // Объект адреса: { id, is_district, village, street, house|building, flat|cabinet }
  location: {
    type: Object,
    required: true,
  },
  errors: {
    type: Object,
    required: true,
  },
  // Префикс ключей ошибок, например "agreement_parties.0.data.location"
  errorPrefix: {
    type: String,
    required: true,
  },
  kind: {
    type: String,
    default: "home",
  },
});

const emit = defineEmits(["update:location"]);

const uid = uniqueId("address");
const isOffice = computed(() => props.kind === "office");
const buildingField = computed(() => (isOffice.value ? "building" : "house"));
const roomField = computed(() => (isOffice.value ? "cabinet" : "flat"));

const { hasError, errorText } = useFieldError(toRef(props, "errors"));
const key = (field) => `${props.errorPrefix}.${field}`;

const model = computed({
  get: () => props.location,
  set: (value) => emit("update:location", value),
});

const { selections, init, onSelect } = useLocationSelect({
  treeRef: toRef(props, "locations"),
  modelRef: model,
});

watch(() => props.locations, init, { immediate: true });

// Адрес поменялся не из списков (подставлен поиском по ИИН) — перестраиваем списки.
// Выбор в самих списках сюда не попадает: id совпадает с выбранным значением
// последнего уровня или ещё не задан.
watch(
  () => props.location?.id,
  (id) => {
    const last = selections.value[selections.value.length - 1]?.selectedId;

    if (id && id !== last) {
      init();
    }
  },
);

const selectColumnClass = computed(() => {
  const count = selections.value.length;

  if (count <= 1) return "lg:col-span-12";
  if (count === 2) return "lg:col-span-6";
  if (count === 3) return "lg:col-span-4";

  return "lg:col-span-3";
});

// Ошибку показываем на первом невыбранном уровне — там, где нужно действие
const isLevelInvalid = (levelIndex) => {
  if (!hasError(key("id"))) return false;

  const firstEmpty = selections.value.findIndex((level) => !level.selectedId);
  const target = firstEmpty === -1 ? selections.value.length - 1 : firstEmpty;

  return levelIndex === target;
};
</script>
