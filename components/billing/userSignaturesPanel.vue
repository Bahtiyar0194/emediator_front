<template>
  <!-- Пакет подписей медиатора в карточке пользователя (админка):
       остаток, начисление пакета и история операций -->
  <section v-if="summary && (summary.payer || summary.history.length)" class="signatures-panel">
    <div class="signatures-panel-head">
      <div>
        <p class="text-inactive mb-1">{{ $t("billing.panel.title") }}</p>
        <p class="signatures-panel-balance">
          {{ $t("billing.signatures_left", { count: summary.balance }) }}
        </p>
        <p class="text-inactive text-sm mb-0">
          {{ $t("billing.panel.stats", { reserved: summary.reserved, spent: summary.spent }) }}
        </p>
      </div>
      <span v-if="!summary.payer" class="badge badge-light">{{ $t("billing.panel.free") }}</span>
    </div>

    <!-- Начисление -->
    <form class="custom-grid mt-4" @submit.prevent="addSignatures">
      <div class="col-span-12 sm:col-span-7">
        <div class="form-group-border select active label-active">
          <i class="pi pi-tag"></i>
          <select v-model="form.type">
            <option v-for="type in ADMIN_TYPES" :key="type" :value="type">
              {{ $t(`billing.type.${type}`) }}
            </option>
          </select>
          <label>{{ $t("billing.panel.type") }}</label>
        </div>
      </div>
      <div class="col-span-12 sm:col-span-5">
        <div class="form-group-border active">
          <i class="pi pi-hashtag"></i>
          <input v-model.number="form.amount" type="number" step="1" placeholder=" " />
          <label :class="{ 'label-error': errors.amount }">
            {{ errors.amount ? errors.amount[0] : $t("billing.panel.amount") }}
          </label>
        </div>
      </div>
      <div class="col-span-12">
        <div class="form-group-border active">
          <i class="pi pi-comment"></i>
          <input v-model.trim="form.comment" type="text" maxlength="255" placeholder=" " />
          <label :class="{ 'label-error': errors.comment }">
            {{ errors.comment ? $t("billing.panel.comment_required") : $t("billing.panel.comment") }}
          </label>
        </div>
      </div>
      <div class="col-span-12">
        <p class="field-hint mb-2">{{ $t(`billing.type_hint.${form.type}`) }}</p>
        <button type="submit" class="btn btn-primary" :disabled="pending">
          <i class="pi" :class="pending ? 'pi-spin pi-spinner' : 'pi-plus'"></i>
          {{ $t("billing.panel.add") }}
        </button>
      </div>
    </form>

    <!-- История -->
    <div v-if="summary.history.length" class="mt-6">
      <p class="text-inactive mb-2">{{ $t("billing.panel.history") }}</p>
      <ul class="signatures-history">
        <li v-for="row in visibleHistory" :key="row.id" class="signatures-history-row">
          <span class="signatures-history-amount" :class="row.amount > 0 ? 'plus' : 'minus'">
            {{ row.amount > 0 ? `+${row.amount}` : row.amount }}
          </span>
          <span class="min-w-0 flex-1">
            <b>{{ $t(`billing.type.${row.type}`) }}</b>
            <span v-if="row.state" class="signatures-state" :class="row.state">
              {{ $t(`billing.state.${row.state}`) }}
            </span>
            <span class="block text-inactive text-sm whitespace-normal">
              {{ formatDateTime(row.created_at, localeProperties.code) }}
              <template v-if="row.admin"> · {{ row.admin }}</template>
              <template v-if="row.comment"> · {{ row.comment }}</template>
            </span>
          </span>
          <button
            v-if="row.state === 'reserved'"
            type="button"
            class="btn btn-sm btn-light"
            :disabled="pending"
            :title="$t('billing.panel.release_hint')"
            @click="release(row)"
          >
            <i class="pi pi-replay"></i>
            {{ $t("billing.panel.release") }}
          </button>
        </li>
      </ul>
      <button
        v-if="summary.history.length > HISTORY_STEP && !showAll"
        type="button"
        class="btn btn-sm btn-light mt-2"
        @click="showAll = true"
      >
        {{ $t("billing.panel.show_all", { count: summary.history.length }) }}
      </button>
    </div>
  </section>
</template>

<script setup>
import { computed, reactive, ref, watch } from "vue";
import { formatDateTime } from "../../utils/formatDate";

const props = defineProps({
  userId: {
    type: Number,
    required: true,
  },
});

const { $axiosPlugin } = useNuxtApp();
const { t, localeProperties } = useI18n();
const toast = useToast();

const ADMIN_TYPES = ["purchase", "grant", "adjust"];
const HISTORY_STEP = 10;

const summary = ref(null);
const pending = ref(false);
const errors = ref({});
const showAll = ref(false);
const form = reactive({ type: "purchase", amount: 10, comment: "" });

const visibleHistory = computed(() =>
  showAll.value ? summary.value.history : summary.value.history.slice(0, HISTORY_STEP),
);

const load = async () => {
  try {
    summary.value = (await $axiosPlugin.get(`/billing/user/${props.userId}`)).data;
  } catch {
    summary.value = null;
  }
};

const addSignatures = async () => {
  pending.value = true;
  errors.value = {};

  try {
    summary.value = {
      ...summary.value,
      ...(await $axiosPlugin.post("/billing/add", {
        user_id: props.userId,
        type: form.type,
        amount: form.amount,
        comment: form.comment || null,
        lang: localeProperties.value.code,
      })).data,
    };
    form.comment = "";
    toast.success({ title: t("billing.panel.added") });
  } catch (err) {
    if (err?.response?.status === 422) {
      errors.value = err.response.data || {};
    } else {
      toast.error({ title: t("an_error_occurred") });
    }
  } finally {
    pending.value = false;
  }
};

const release = async (row) => {
  if (!window.confirm(t("billing.panel.release_confirm"))) return;

  pending.value = true;

  try {
    await $axiosPlugin.post(`/billing/release/${row.id}`, { lang: localeProperties.value.code });
    await load();
    toast.success({ title: t("billing.panel.released") });
  } catch (err) {
    toast.error({ title: err?.response?.data?.message || t("an_error_occurred") });
  } finally {
    pending.value = false;
  }
};

watch(
  () => props.userId,
  () => {
    showAll.value = false;
    errors.value = {};
    load();
  },
  { immediate: true },
);
</script>
