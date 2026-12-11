<template>
  <!-- Плашка о пакете подписей на главной медиатора:
       подписи кончились (красная) → осталось мало (жёлтая) → приветствие со стартовыми (синяя) -->
  <div v-if="kind" class="signatures-banner" :class="kind" role="status">
    <i class="pi signatures-banner-icon" :class="icon" aria-hidden="true"></i>

    <div class="min-w-0 flex-1">
      <p class="signatures-banner-title">{{ title }}</p>
      <p class="signatures-banner-text">{{ text }}</p>
    </div>

    <div class="signatures-banner-actions">
      <button type="button" class="btn btn-sm" :class="kind === 'welcome' ? 'btn-light' : 'btn-primary'" @click="$emit('open')">
        {{ kind === "welcome" ? $t("billing.banner.more") : $t("billing.banner.topup") }}
      </button>
      <button
        v-if="kind !== 'empty'"
        type="button"
        class="btn btn-sm btn-light"
        :aria-label="$t('billing.banner.hide')"
        :title="$t('billing.banner.hide')"
        @click="hide"
      >
        <i class="pi pi-times"></i>
      </button>
    </div>
  </div>
</template>

<script setup>
import { computed, ref, watch } from "vue";

const props = defineProps({
  // Ответ /billing/me
  billing: {
    type: Object,
    default: null,
  },
  userId: {
    type: Number,
    default: null,
  },
});

defineEmits(["open"]);

const { t } = useI18n();

// Скрытие запоминаем на этом устройстве: приветствие — навсегда, «осталось мало» — до следующего
// изменения остатка (потратил или пополнил — плашка покажется снова с новым числом)
const storageKey = (name) => `emediator.signatures.${name}.${props.userId}`;
const welcomeHidden = ref(false);
const lowHiddenAt = ref(null);

const read = () => {
  try {
    welcomeHidden.value = localStorage.getItem(storageKey("welcomeHidden")) === "1";
    lowHiddenAt.value = localStorage.getItem(storageKey("lowHiddenAt"));
  } catch {
    /* хранилище недоступно — показываем плашки как обычно */
  }
};

const write = (name, value) => {
  try {
    localStorage.setItem(storageKey(name), value);
  } catch {
    /* скрываем до перезагрузки */
  }
};

watch(() => props.userId, (id) => id && read(), { immediate: true });

const balance = computed(() => props.billing?.balance ?? 0);
// Соглашения в работе: каждое при подписании всеми спишет подпись
const open = computed(() => props.billing?.open ?? 0);
const short = computed(() => open.value > balance.value);

const kind = computed(() => {
  if (!props.billing?.payer) return null;
  if (balance.value < 1) return "empty";
  // Мало подписей или соглашений в работе больше, чем подписей; скрытие — до изменения этих чисел
  if (balance.value <= 2 || short.value) {
    return lowHiddenAt.value === lowKey.value ? null : "low";
  }
  if (props.billing.starter_only && !welcomeHidden.value) return "welcome";
  return null;
});

const lowKey = computed(() => `${balance.value}/${open.value}`);

const icon = computed(
  () => ({ empty: "pi-ban", low: "pi-exclamation-triangle", welcome: "pi-gift" })[kind.value],
);

const title = computed(() => {
  if (kind.value === "empty") return t("billing.empty.title");
  if (kind.value === "low") {
    if (short.value) return t("billing.banner.short_title", { open: open.value, count: balance.value });
    return balance.value === 1
      ? t("billing.banner.low_last")
      : t("billing.banner.low_title", { count: balance.value });
  }
  return t("billing.banner.welcome_title", { count: props.billing.welcome || 3 });
});

const text = computed(() => {
  if (kind.value === "empty") return t("billing.empty.text");
  if (kind.value === "low") return t(short.value ? "billing.banner.short_text" : "billing.banner.low_text");
  return t("billing.banner.welcome_text");
});

const hide = () => {
  if (kind.value === "welcome") {
    welcomeHidden.value = true;
    write("welcomeHidden", "1");
  } else if (kind.value === "low") {
    lowHiddenAt.value = lowKey.value;
    write("lowHiddenAt", lowKey.value);
  }
};
</script>
