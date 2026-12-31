<template>
  <!-- Пакет подписей медиатора: остаток, правила и покупка пакета по Kaspi QR.
       Когда подписей нет — то же окно с заголовком «Подписи закончились» -->
  <modal
    :show="show"
    :onClose="close"
    :className="'modal-2xl'"
    :showLoader="false"
    :showPendingText="false"
    :closeOnClickSelf="true"
  >
    <template v-slot:header_content>
      <h4>
        <template v-if="order">{{ $t("billing.order.title", { number: order.number }) }}</template>
        <template v-else>{{ isEmpty ? $t("billing.empty.title") : $t("billing.info.title") }}</template>
      </h4>
    </template>
    <template v-slot:body_content>
      <!-- ===== Заказ: оплата по QR ===== -->
      <template v-if="order">
        <div class="signatures-order-sum">
          <span>{{ $t("billing.order.package", { count: order.signatures }) }}</span>
          <b>{{ money(order.price) }}</b>
        </div>

        <div class="signatures-qr">
          <img
            v-if="!qrFailed"
            :src="QR_SRC"
            :alt="$t('billing.order.qr_alt')"
            width="240"
            height="240"
            @error="qrFailed = true"
          />
          <p v-else class="text-inactive text-sm mb-0">{{ $t("billing.order.qr_missing") }}</p>
        </div>

        <ol class="signatures-steps">
          <li>{{ $t("billing.order.step_pay", { price: money(order.price) }) }}</li>
          <li>{{ $t("billing.order.step_tell", { number: order.number }) }}</li>
          <li>{{ $t("billing.order.step_wait", { count: order.signatures }) }}</li>
        </ol>

        <p class="text-inactive text-sm">
          <i class="ph ph-phone" aria-hidden="true"></i>
          <a :href="`tel:${$contacts.phone}`">{{ $contacts.phone_format }}</a>
        </p>

        <div class="btn-wrap justify-between mt-4">
          <div class="btn-wrap">
            <button type="button" class="btn btn-light" @click="order = null">
              <i class="ph ph-arrow-left"></i>
              {{ $t("back") }}
            </button>
            <button type="button" class="btn btn-light text-danger" :disabled="pending" @click="cancelOrder">
              {{ $t("billing.order.cancel") }}
            </button>
          </div>
          <a class="btn btn-success" :href="whatsappLink(order)" target="_blank" rel="noopener">
            <i class="ph ph-whatsapp-logo"></i>
            {{ $t("billing.order.whatsapp") }}
          </a>
        </div>
      </template>

      <!-- ===== Пакет: остаток, правила, покупка ===== -->
      <template v-else>
        <p v-if="isEmpty">{{ $t("billing.empty.text") }}</p>

        <div v-if="billing" class="signatures-stats">
          <div class="signatures-stat" :class="{ empty: isEmpty, low: isLow }">
            <span class="signatures-stat-value">{{ billing.balance }}</span>
            <span class="signatures-stat-label">{{ $t("billing.info.left") }}</span>
          </div>
          <div class="signatures-stat" :title="$t('billing.info.open_hint')">
            <span class="signatures-stat-value">{{ billing.open ?? 0 }}</span>
            <span class="signatures-stat-label">{{ $t("billing.info.open") }}</span>
          </div>
          <div class="signatures-stat">
            <span class="signatures-stat-value">{{ billing.spent }}</span>
            <span class="signatures-stat-label">{{ $t("billing.info.spent") }}</span>
          </div>
        </div>

        <!-- Неоплаченные заказы — можно вернуться к QR -->
        <div v-if="billing?.orders?.length" class="mb-4">
          <p class="mb-1"><b>{{ $t("billing.order.pending_title") }}</b></p>
          <ul class="signatures-pending">
            <li v-for="item in billing.orders" :key="item.id">
              <span class="min-w-0 flex-1">
                {{ $t("billing.order.number", { number: item.number }) }} ·
                {{ $t("billing.order.package", { count: item.signatures }) }} · {{ money(item.price) }}
              </span>
              <button type="button" class="btn btn-sm btn-light" @click="order = item">
                {{ $t("billing.order.open") }}
              </button>
            </li>
          </ul>
        </div>

        <!-- Пакеты -->
        <div v-if="billing?.packages?.length" class="mb-4">
          <p class="mb-2"><b>{{ $t("billing.order.choose") }}</b></p>
          <div class="signatures-packages" role="radiogroup">
            <button
              v-for="item in billing.packages"
              :key="item.id"
              type="button"
              role="radio"
              class="signatures-package"
              :class="{ active: selected === item.id }"
              :aria-checked="selected === item.id"
              @click="selected = item.id"
            >
              <span v-if="item.recommended" class="signatures-package-badge">{{ $t("billing.order.popular") }}</span>
              <span class="signatures-package-count">{{ $t("billing.order.package", { count: item.signatures }) }}</span>
              <span class="signatures-package-price">{{ money(item.price) }}</span>
              <span class="signatures-package-unit">
                {{ $t("billing.order.per_signature", { price: money(Math.round(item.price / item.signatures)) }) }}
              </span>
            </button>
          </div>
          <button type="button" class="btn btn-primary w-full mt-3" :disabled="!selected || pending" @click="createOrder">
            <i class="ph" :class="pending ? 'ph-spin ph-spinner-gap' : 'ph-qr-code'"></i>
            {{ $t("billing.order.create") }}
          </button>
        </div>

        <!-- Как это работает -->
        <ul class="signatures-rules">
          <li>
            <i class="ph ph-seal-check" aria-hidden="true"></i>
            <span>{{ $t("billing.one_signature") }}</span>
          </li>
          <li>
            <i class="ph ph-check-circle" aria-hidden="true"></i>
            <span>{{ $t("billing.info.charge_rule") }}</span>
          </li>
          <li>
            <i class="ph ph-plus-circle" aria-hidden="true"></i>
            <span>{{ $t("billing.info.create_rule") }}</span>
          </li>
          <li v-if="billing?.starter_only">
            <i class="ph ph-gift" aria-hidden="true"></i>
            <span>{{ $t("billing.info.starter_rule", { count: billing.welcome || 5 }) }}</span>
          </li>
        </ul>

        <p class="text-inactive text-sm mb-1">{{ $t("billing.info.questions") }}</p>
        <ul class="no-signatures-contacts text-sm">
          <li>
            <i class="ph ph-phone" aria-hidden="true"></i>
            <a :href="`tel:${$contacts.phone}`">{{ $contacts.phone_format }}</a>
          </li>
          <li>
            <i class="ph ph-envelope-simple" aria-hidden="true"></i>
            <a :href="`mailto:${$contacts.email}`">{{ $contacts.email }}</a>
          </li>
        </ul>
      </template>
    </template>
  </modal>
</template>

<script setup>
import { computed, ref, watch } from "vue";
import modal from "../ui/modal.vue";

const props = defineProps({
  show: {
    type: Boolean,
    default: false,
  },
  onClose: {
    type: Function,
    required: true,
  },
  // Ответ /billing/me: { balance, spent, open, starter_only, welcome, packages, orders }
  billing: {
    type: Object,
    default: null,
  },
});

// Заказ создан или отменён — странице нужно перечитать /billing/me
const emit = defineEmits(["changed"]);

// QR для оплаты через Kaspi — файл public/img/kaspi/qr.png
const QR_SRC = "/img/kaspi/qr.png";

const { $axiosPlugin, $contacts } = useNuxtApp();
const { t, localeProperties } = useI18n();
const toast = useToast();

const order = ref(null);
const selected = ref(null);
const pending = ref(false);
const qrFailed = ref(false);

const isEmpty = computed(() => (props.billing?.balance ?? 0) < 1);
const isLow = computed(() => !isEmpty.value && props.billing.balance <= 2);

// По умолчанию выбран рекомендуемый пакет (отмечает администратор), иначе средний
watch(
  () => [props.show, props.billing?.packages],
  () => {
    const packages = props.billing?.packages || [];
    if (props.show && !packages.some((item) => item.id === selected.value)) {
      const preferred = packages.find((item) => item.recommended) || packages[Math.floor(packages.length / 2)];
      selected.value = preferred?.id ?? null;
    }
  },
  { immediate: true },
);

const money = (value) => `${new Intl.NumberFormat("ru-RU").format(value)} ₸`;

const whatsappLink = (item) => {
  const text = t("billing.order.whatsapp_text", {
    number: item.number,
    count: item.signatures,
    price: money(item.price),
  });

  return `https://wa.me/${String($contacts.phone).replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;
};

const close = () => {
  order.value = null;
  props.onClose();
};

const createOrder = async () => {
  pending.value = true;

  try {
    const res = await $axiosPlugin.post("/billing/order", {
      package_id: selected.value,
      lang: localeProperties.value.code,
    });
    order.value = res.data;
    qrFailed.value = false;
    emit("changed");
  } catch (err) {
    toast.error({ title: err?.response?.data?.message || t("an_error_occurred") });
  } finally {
    pending.value = false;
  }
};

const cancelOrder = async () => {
  if (!window.confirm(t("billing.order.cancel_confirm", { number: order.value.number }))) return;

  pending.value = true;

  try {
    await $axiosPlugin.post(`/billing/order/${order.value.id}/cancel`, { lang: localeProperties.value.code });
    order.value = null;
    toast.success({ title: t("billing.order.cancelled") });
    emit("changed");
  } catch (err) {
    toast.error({ title: err?.response?.data?.message || t("an_error_occurred") });
  } finally {
    pending.value = false;
  }
};
</script>
