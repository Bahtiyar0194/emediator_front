<template>
  <!-- Уведомления на почту: включены по умолчанию, здесь выключаются. О чём пишем — settings.types -->
  <section class="card cabinet-card">
    <h2 class="cabinet-title">{{ $t("pages.profile.email.title") }}</h2>
    <p class="mb-2">{{ $t("pages.profile.email.text", { email: settings.email || "—" }) }}</p>
    <ul class="mb-4 pl-5 list-disc">
      <li v-for="type in settings.types" :key="type">{{ $t(`pages.profile.email.types.${type}`) }}</li>
    </ul>

    <label class="custom-checkbox">
      <input type="checkbox" :checked="settings.enabled" :disabled="busy" @change="toggle($event.target)" />
      <span>{{ $t("pages.profile.email.consent") }}</span>
    </label>
  </section>
</template>

<script setup>
import { ref } from "vue";

defineProps({
  // { enabled, email, types: ['turn', 'contract', 'signatures'] } из /cabinet/profile
  settings: { type: Object, required: true },
});

const emit = defineEmits(["update"]);

const { $axiosPlugin } = useNuxtApp();
const { t, localeProperties } = useI18n();
const toast = useToast();
const busy = ref(false);

const toggle = async (input) => {
  const enabled = input.checked;
  busy.value = true;

  try {
    const { data } = await $axiosPlugin.post("/cabinet/email_notifications", { enabled }, { params: { lang: localeProperties.value.code } });
    emit("update", data.email_notifications);
    toast.success({ title: t(enabled ? "pages.profile.email.on" : "pages.profile.email.off") });
  } catch (error) {
    toast.error({ title: error?.response?.data?.message || t("an_error_occurred") });
    input.checked = !enabled; // не сохранилось — галочка возвращается
  } finally {
    busy.value = false;
  }
};
</script>
