<template>
  <!-- ФИО медиатора в родительном падеже: «с участием медиатора …» в соглашении (русская версия) -->
  <section class="card cabinet-card">
    <h2 class="cabinet-title">{{ $t("pages.profile.genitive.title") }}</h2>
    <p>{{ $t("pages.profile.genitive.text") }}</p>

    <form @submit.prevent="save(value)">
      <div class="form-group-border active">
        <i class="ph ph-user" aria-hidden="true"></i>
        <input :id="`${uid}-genitive`" v-model="value" type="text" maxlength="255" placeholder=" " :disabled="busy" />
        <label :for="`${uid}-genitive`">{{ $t("pages.profile.genitive.label") }}</label>
      </div>
      <p class="field-hint mt-1.5">
        <i class="ph ph-info" aria-hidden="true"></i>
        {{ $t("pages.profile.genitive.example", { name: value.trim() || genitive.auto }) }}
      </p>

      <div class="btn-wrap mt-4">
        <button type="submit" class="btn btn-primary" :disabled="busy || !changed">
          <i class="ph ph-floppy-disk" aria-hidden="true"></i>
          {{ $t("pages.profile.genitive.save") }}
        </button>
        <button v-if="genitive.custom" type="button" class="btn btn-light" :disabled="busy" @click="save('')">
          <i class="ph ph-arrow-counter-clockwise" aria-hidden="true"></i>
          {{ $t("pages.profile.genitive.reset") }}
        </button>
      </div>
    </form>
  </section>
</template>

<script setup>
import { computed, ref, watch } from "vue";
import { uniqueId } from "../../utils/uniqueId";

const props = defineProps({
  // { value, auto, custom } из /cabinet/profile
  genitive: { type: Object, required: true },
});

const emit = defineEmits(["update"]);

const { $axiosPlugin } = useNuxtApp();
const { t, localeProperties } = useI18n();
const toast = useToast();
const uid = uniqueId("name-genitive");
const busy = ref(false);
const value = ref(props.genitive.value);

watch(
  () => props.genitive.value,
  (next) => (value.value = next),
);

const changed = computed(() => value.value.trim().replace(/\s+/g, " ") !== props.genitive.value);

const save = async (next) => {
  busy.value = true;

  try {
    const { data } = await $axiosPlugin.post("/cabinet/name_genitive", { value: next }, { params: { lang: localeProperties.value.code } });
    emit("update", data.name_genitive);
    value.value = data.name_genitive.value;
    toast.success({ title: t("pages.profile.genitive.saved") });
  } catch (error) {
    toast.error({ title: error?.response?.data?.message || error?.response?.data?.value?.[0] || t("an_error_occurred") });
  } finally {
    busy.value = false;
  }
};
</script>
