<template>
  <!-- Уведомления в Telegram: бот присылает копии уведомлений колокольчика -->
  <section class="card cabinet-card">
    <h2 class="cabinet-title">{{ $t("pages.profile.telegram.title") }}</h2>
    <p>{{ $t("pages.profile.telegram.text") }}</p>

    <template v-if="telegram.linked">
      <div class="cabinet-status mb-4" role="status">
        <p class="mb-0">
          <i class="pi pi-check-circle mr-1" aria-hidden="true"></i>
          <b>{{ $t("pages.profile.telegram.connected") }}</b>
        </p>
      </div>

      <p class="mb-2"><b>{{ $t("pages.profile.telegram.groups_title") }}</b></p>
      <div class="flex flex-col gap-2 mb-4">
        <label v-for="group in telegram.groups" :key="group" class="custom-checkbox">
          <input
            type="checkbox"
            :checked="!telegram.muted.includes(group)"
            :disabled="busy"
            @change="toggle(group, $event.target)"
          />
          <span>{{ $t(`pages.profile.telegram.groups.${group}`) }}</span>
        </label>
      </div>

      <button type="button" class="cabinet-link cabinet-link-danger" :disabled="busy" @click="unlink">
        {{ $t("pages.profile.telegram.unlink") }}
      </button>
    </template>

    <template v-else>
      <div v-if="url" class="cabinet-status mb-4" role="status">
        <p class="mb-1">
          <i class="pi pi-clock mr-1" aria-hidden="true"></i>
          <b>{{ $t("pages.profile.telegram.waiting") }}</b>
        </p>
        <a :href="url" target="_blank" rel="noopener" class="cabinet-link">{{ $t("pages.profile.telegram.open_bot") }}</a>
      </div>

      <button type="button" class="btn btn-primary" :disabled="busy" @click="connect">
        <i class="pi pi-telegram"></i>
        {{ $t("pages.profile.telegram.connect") }}
      </button>
    </template>
  </section>
</template>

<script setup>
import { onBeforeUnmount, ref } from "vue";

const props = defineProps({
  // { linked, muted: [...], groups: [...] } из /cabinet/profile
  telegram: { type: Object, required: true },
});

const emit = defineEmits(["update"]);

// Пока человек нажимает «Старт» в Telegram, спрашиваем сервер, подключился ли он.
// Ссылка живёт 15 минут — дольше ждать незачем
const POLL_MS = 3000;
const WAIT_MS = 15 * 60 * 1000;

const { $axiosPlugin } = useNuxtApp();
const { t, localeProperties } = useI18n();
const toast = useToast();
const busy = ref(false);
const url = ref(null);
let timer = null;
let waitUntil = 0;

const params = () => ({ lang: localeProperties.value.code });

const stopWaiting = () => {
  clearTimeout(timer);
  timer = null;
};

const check = async () => {
  try {
    const { data } = await $axiosPlugin.get("/cabinet/telegram", { params: params() });

    if (data.telegram?.linked) {
      url.value = null;
      emit("update", data.telegram);
      toast.success({ title: t("pages.profile.telegram.connected") });
      return;
    }
  } catch {
    // Сеть моргнула — спросим ещё раз
  }

  if (Date.now() < waitUntil) timer = setTimeout(check, POLL_MS);
  else url.value = null;
};

const connect = async () => {
  busy.value = true;

  try {
    const { data } = await $axiosPlugin.post("/cabinet/telegram/link", params());
    url.value = data.url;
    // Окно может не открыться (Safari блокирует после запроса) — тогда остаётся ссылка «Открыть бота»
    window.open(data.url, "_blank", "noopener");
    stopWaiting();
    waitUntil = Date.now() + WAIT_MS;
    timer = setTimeout(check, POLL_MS);
  } catch (error) {
    toast.error({ title: error?.response?.data?.message || t("an_error_occurred") });
  } finally {
    busy.value = false;
  }
};

const save = async (muted) => {
  busy.value = true;

  try {
    const { data } = await $axiosPlugin.post("/cabinet/telegram/settings", { ...params(), muted });
    emit("update", data.telegram);
    toast.success({ title: t("pages.profile.telegram.saved") });
    return true;
  } catch (error) {
    toast.error({ title: error?.response?.data?.message || t("an_error_occurred") });
    return false;
  } finally {
    busy.value = false;
  }
};

const toggle = async (group, input) => {
  const muted = input.checked
    ? props.telegram.muted.filter((item) => item !== group)
    : [...props.telegram.muted, group];

  // Не сохранилось — галочка возвращается
  if (!(await save(muted))) input.checked = !input.checked;
};

const unlink = async () => {
  busy.value = true;

  try {
    const { data } = await $axiosPlugin.post("/cabinet/telegram/unlink", params());
    emit("update", data.telegram);
    toast.success({ title: t("pages.profile.telegram.unlinked") });
  } catch (error) {
    toast.error({ title: error?.response?.data?.message || t("an_error_occurred") });
  } finally {
    busy.value = false;
  }
};

onBeforeUnmount(stopWaiting);
</script>
