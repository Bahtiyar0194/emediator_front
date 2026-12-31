<template>
  <!-- Выбранный шаблон (договора или соглашения): переименовать или удалить -->
  <div class="template-actions">
    <!-- Переименование -->
    <template v-if="action === 'rename'">
      <div class="form-group-border active flex-1 min-w-[14rem]">
        <i class="ph ph-pencil-simple" aria-hidden="true"></i>
        <input
          :id="`${uid}-rename`"
          ref="renameInput"
          v-model="renameValue"
          type="text"
          placeholder=" "
          :aria-invalid="renameError ? 'true' : null"
          @keydown.enter.prevent="renameTemplate"
          @keydown.esc.prevent="action = null"
        />
        <label :for="`${uid}-rename`" :class="{ 'label-error': renameError }">
          {{ renameError || $t(`${i18nPrefix}.name`) }}
        </label>
      </div>
      <button type="button" class="btn btn-primary btn-sm" :disabled="pending" @click="renameTemplate">
        <i class="ph ph-check"></i>
        {{ $t("save") }}
      </button>
      <button type="button" class="btn btn-light btn-sm" @click="action = null">
        {{ $t("cancel") }}
      </button>
    </template>

    <!-- Подтверждение удаления -->
    <template v-else-if="action === 'delete'">
      <p class="template-actions-text text-danger" role="alert">
        <i class="ph ph-warning mr-1" aria-hidden="true"></i>
        {{ $t(`${i18nPrefix}.delete_confirm`, { name: template.template_name }) }}
      </p>
      <button type="button" class="btn btn-danger btn-sm" :disabled="pending" @click="deleteTemplate">
        <i class="ph ph-trash"></i>
        {{ $t("delete") }}
      </button>
      <button type="button" class="btn btn-light btn-sm" @click="action = null">
        {{ $t("cancel") }}
      </button>
    </template>

    <template v-else>
      <p class="template-actions-text">
        <i class="ph ph-file-text text-corp mr-1" aria-hidden="true"></i>
        <b>{{ template.template_name }}</b>
      </p>
      <button type="button" class="btn btn-light btn-sm" @click="startRename">
        <i class="ph ph-pencil-simple"></i>
        {{ $t(`${i18nPrefix}.rename`) }}
      </button>
      <button type="button" class="btn btn-outline-danger btn-sm" @click="action = 'delete'">
        <i class="ph ph-trash"></i>
        {{ $t(`${i18nPrefix}.delete`) }}
      </button>
    </template>
  </div>
</template>

<script setup>
import { nextTick, ref, toRefs, watch } from "vue";
import { uniqueId } from "../../utils/uniqueId";

const props = defineProps({
  // Шаблон из списка: { template_id, template_name, ... } — название обновляется на месте
  template: {
    type: Object,
    required: true,
  },
  // Адрес шаблонов: /agreement/contract_templates или /agreement/agreement_templates
  endpoint: {
    type: String,
    required: true,
  },
  // Ключи текстов: rename, delete, delete_confirm, renamed, deleted, name
  i18nPrefix: {
    type: String,
    required: true,
  },
});

const emit = defineEmits(["renamed", "deleted"]);

const { template, endpoint, i18nPrefix } = toRefs(props);
const { t } = useI18n();
const { $axiosPlugin } = useNuxtApp();
const toast = useToast();

const uid = uniqueId("template");
const action = ref(null);
const pending = ref(false);
const renameValue = ref("");
const renameError = ref(null);
const renameInput = ref(null);

// Другой шаблон — закрываем начатое переименование или удаление
watch(
  () => template.value.template_id,
  () => {
    action.value = null;
  },
);

const startRename = async () => {
  renameValue.value = template.value.template_name || "";
  renameError.value = null;
  action.value = "rename";
  await nextTick();
  renameInput.value?.focus();
};

const apiErrorText = (err) =>
  err?.response?.data?.message || err?.response?.data?.name?.[0] || t("an_error_occurred");

const renameTemplate = async () => {
  if (pending.value) return;

  pending.value = true;
  renameError.value = null;

  try {
    const res = await $axiosPlugin.post(
      `${endpoint.value}/${template.value.template_id}/rename`,
      { name: renameValue.value },
    );

    template.value.template_name = res.data.template_name;
    action.value = null;
    emit("renamed", res.data.template_name);
    toast.success({ title: t(`${i18nPrefix.value}.renamed`) });
  } catch (err) {
    if (err?.response?.status === 422) {
      renameError.value = err.response.data.name?.[0] || t("an_error_occurred");
    } else {
      toast.error({ title: t("an_error_occurred"), message: apiErrorText(err) });
    }
  } finally {
    pending.value = false;
  }
};

const deleteTemplate = async () => {
  if (pending.value) return;

  pending.value = true;

  try {
    await $axiosPlugin.post(`${endpoint.value}/${template.value.template_id}/delete`);

    action.value = null;
    emit("deleted", template.value.template_id);
    toast.success({ title: t(`${i18nPrefix.value}.deleted`) });
  } catch (err) {
    toast.error({ title: t("an_error_occurred"), message: apiErrorText(err) });
  } finally {
    pending.value = false;
  }
};
</script>
