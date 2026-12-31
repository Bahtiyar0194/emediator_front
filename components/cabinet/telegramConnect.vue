<template>
  <!-- Не подключён: яркий баннер, зовёт подключить -->
  <section v-if="!telegram.linked" class="tg-banner" aria-labelledby="tg-banner-title">
    <i class="ph ph-telegram-logo tg-banner-bg" aria-hidden="true"></i>
    <div class="tg-banner-icon" aria-hidden="true"><i class="ph-duotone ph-telegram-logo"></i></div>

    <div class="tg-banner-body">
      <h2 id="tg-banner-title" class="tg-banner-title">{{ $t("pages.profile.telegram.banner_title") }}</h2>

      <template v-if="url">
        <p class="tg-banner-text" role="status">{{ $t("pages.profile.telegram.waiting") }}</p>
        <a :href="url" target="_blank" rel="noopener" class="tg-banner-link">{{ $t("pages.profile.telegram.open_bot") }}</a>
      </template>
      <template v-else>
        <p class="tg-banner-text">{{ $t("pages.profile.telegram.banner_text") }}</p>
        <ul class="tg-banner-chips">
          <li><i class="ph ph-note-pencil" aria-hidden="true"></i>{{ $t("pages.profile.telegram.chip_documents") }}</li>
          <li><i class="ph ph-bell" aria-hidden="true"></i>{{ $t("pages.profile.telegram.chip_turn") }}</li>
          <li><i class="ph ph-shield" aria-hidden="true"></i>{{ $t("pages.profile.telegram.chip_private") }}</li>
        </ul>
      </template>
    </div>

    <button type="button" class="tg-banner-button" :disabled="busy" @click="connect">
      <i class="ph ph-telegram-logo" aria-hidden="true"></i>
      {{ $t("pages.profile.telegram.connect_short") }}
      <i class="ph ph-arrow-right" aria-hidden="true"></i>
    </button>
  </section>

  <!-- Подключён: обычная карточка с настройками -->
  <section v-else class="card cabinet-card">
    <h2 class="cabinet-title">{{ $t("pages.profile.telegram.title") }}</h2>
    <p>{{ $t("pages.profile.telegram.text") }}</p>

    <div class="cabinet-status mb-4" role="status">
      <p class="mb-0">
        <i class="ph ph-check-circle mr-1" aria-hidden="true"></i>
        <b>{{ $t("pages.profile.telegram.connected") }}</b>
      </p>
      <!-- Какой именно Telegram: если ссылку переслали другому человеку, это сразу видно -->
      <template v-if="telegram.account">
        <p class="tg-account mb-0 mt-2">
          <i class="ph ph-telegram-logo" aria-hidden="true"></i>
          <span>
            {{ $t("pages.profile.telegram.account") }}
            <b>{{ accountLabel }}</b>
          </span>
        </p>
        <p class="tg-account-hint mb-0 mt-1">{{ $t("pages.profile.telegram.account_hint") }}</p>
      </template>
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
  </section>
</template>

<script setup>
import { computed, onBeforeUnmount, ref } from "vue";

const props = defineProps({
  // { linked, account: { name, username } | null, muted: [...], groups: [...] } из /cabinet/profile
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

// «Айдар Тестов (@aidar_t)», только имя или только @username — что есть в Telegram
const accountLabel = computed(() => {
  const { name, username } = props.telegram.account || {};
  const handle = username ? `@${username}` : "";

  return name && handle ? `${name} (${handle})` : name || handle;
});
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
