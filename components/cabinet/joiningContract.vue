<template>
  <section class="card cabinet-card">
    <h2 class="cabinet-title">{{ $t("pages.profile.contract.title") }}</h2>

    <template v-if="contract.required">
      <div class="cabinet-status returned" role="status">
        <p class="mb-1"><b>{{ $t(`pages.profile.contract.${kind}.title`) }}</b></p>
        <p class="mb-0 text-sm">{{ $t(`pages.profile.contract.${kind}.text`) }}</p>
        <p v-if="notice" class="mb-0 mt-1 text-sm" :class="{ 'text-danger': notice.overdue }">
          {{ $t(`pages.profile.contract.${notice.overdue ? "overdue_title" : "due_title"}`, { date: formatDateOnly(notice.due) }) }}.
          {{ $t(`pages.profile.contract.${notice.overdue ? "overdue_text" : "due_text"}`) }}
        </p>
      </div>
      <button type="button" class="btn btn-primary" :disabled="preparing" @click="open">
        <i class="ph" :class="preparing ? 'ph-spin ph-spinner-gap' : 'ph-pencil-line'" aria-hidden="true"></i>
        {{ $t("pages.profile.contract.open") }}
      </button>
    </template>

    <div v-if="contract.signed" :class="{ 'mt-4': contract.required }">
      <p>
        <i class="ph ph-check-circle text-green-600 mr-1" aria-hidden="true"></i>
        {{ $t("pages.profile.contract.signed_at", { date: formatDateTime(contract.signed.signed_at, locale), version: contract.signed.version }) }}
      </p>
      <p v-if="contract.signed.terminated_at" class="text-sm">
        <i class="ph ph-prohibit mr-1" aria-hidden="true"></i>
        {{ $t("pages.profile.contract.terminated_at", { date: formatDateTime(contract.signed.terminated_at, locale) }) }}
      </p>
      <div class="btn-wrap">
        <button type="button" class="btn btn-light" @click="view">
          <i class="ph ph-file-text" aria-hidden="true"></i>
          {{ $t("pages.profile.contract.view") }}
        </button>
        <button type="button" class="btn btn-light" :title="$t('pages.profile.contract.cms_hint')" @click="downloadCms">
          <i class="ph ph-download-simple" aria-hidden="true"></i>
          {{ $t("pages.profile.contract.cms") }}
        </button>
      </div>
    </div>
  </section>

  <!-- Сначала текст договора, затем способ подписи -->
  <modal
    :show="visible"
    :onClose="close"
    :className="step === 'read' ? 'modal-4xl' : 'modal-xl'"
    :loaderOpacityFull="true"
    :showLoader="pending"
    :showPendingText="true"
    :closeOnClickSelf="false"
  >
    <template v-slot:header_content>
      <h4>{{ $t(step === "read" ? "pages.profile.contract.title" : "pages.profile.contract.sign_title") }}</h4>
    </template>
    <template v-slot:body_content>
      <template v-if="step === 'read'">
        <div class="contract-viewer">
          <client-only><PdfViewer v-if="pdf" :source="pdf" /></client-only>
        </div>
        <div class="contract-actions">
          <p class="mb-0 text-sm text-inactive">{{ $t("pages.profile.contract.read_hint") }}</p>
          <div class="btn-wrap">
            <button type="button" class="btn btn-light" @click="downloadDraft">
              <i class="ph ph-download-simple" aria-hidden="true"></i>
              {{ $t("pages.profile.contract.download") }}
            </button>
            <button type="button" class="btn btn-primary" @click="step = 'sign'">
              {{ $t("pages.profile.contract.to_sign") }}
              <i class="ph ph-arrow-right" aria-hidden="true"></i>
            </button>
          </div>
        </div>
      </template>

      <template v-else>
        <button v-if="!signQR" type="button" class="cabinet-link mb-4" @click="backToText">
          <i class="ph ph-arrow-left" aria-hidden="true"></i>
          {{ $t("pages.profile.contract.to_text") }}
        </button>
        <signButtons
          :mode="'documents'"
          :signError="signError"
          :signQR="signQR"
          :signWithNCALayer="signWithNCALayer"
          :getQR="getQR"
          :clearQR="reset"
          :retry="reset"
        />
      </template>
    </template>
  </modal>
</template>

<script setup>
import { computed, ref, shallowRef } from "vue";
import modal from "../ui/modal.vue";
import signButtons from "../sign/signButtons.vue";
import { useJoiningContractSign } from "../../composables/useJoiningContractSign";
import { isChunkLoadError } from "../../utils/chunkError";
import { downloadBytes } from "../../utils/downloadBytes";
import { formatDateOnly, formatDateTime } from "../../utils/formatDate";
import { openBlob } from "../../utils/openBlob";
import { PdfViewer, loadPdfViewer } from "../../utils/pdfViewer";

const props = defineProps({
  // { required, signed: { uuid, version, signed_at, terminated_at } | null }
  contract: { type: Object, required: true },
  // Уже медиатор: договор подписывает, чтобы продолжить работу, а не чтобы начать
  isMediator: { type: Boolean, default: false },
  // Срок для действующего медиатора: { due, overdue } или null
  notice: { type: Object, default: null },
});

const emit = defineEmits(["signed", "stale"]);

const { $axiosPlugin } = useNuxtApp();
const { t, localeProperties } = useI18n();
const toast = useToast();

const locale = computed(() => localeProperties.value.code);

// Новый медиатор, действующий без договора или вышла новая редакция
const kind = computed(() => (!props.isMediator ? "new" : props.contract.signed ? "updated" : "existing"));

const visible = ref(false);
const preparing = ref(false);
const step = ref("read");
const uuid = ref(null);
const pdf = shallowRef(null); // его забирает просмотрщик
let bytes = null; // копия для подписи и скачивания

const { signError, signQR, pending, signWithNCALayer, getQR, reset } = useJoiningContractSign({
  getContract: () => ({ uuid: uuid.value, bytes }),
  onSigned: () => {
    close();
    toast.success({ title: t("pages.profile.contract.done") });
    emit("signed");
  },
  onStale: (message) => {
    close();
    toast.error({ title: message || t("an_error_occurred") });
    emit("stale");
  },
});

const showText = () => {
  pdf.value = bytes.slice(0);
  step.value = "read";
};

const open = async () => {
  preparing.value = true;

  try {
    uuid.value = (await $axiosPlugin.post("/joining_contract", { lang: locale.value })).data.uuid;
    const [file] = await Promise.all([
      $axiosPlugin.get(`/joining_contract/${uuid.value}/file`, { responseType: "arraybuffer" }),
      loadPdfViewer(),
    ]);

    bytes = file.data;
    reset();
    showText();
    visible.value = true;
  } catch (err) {
    // Вкладка открыта со старой сборкой сайта
    if (isChunkLoadError(err)) reloadNuxtApp();

    toast.error({ title: err?.response?.data?.message || t("an_error_occurred") });
    // Договор уже не нужен: заявку отозвали или вернули в другой вкладке
    if (err?.response?.status === 422) emit("stale");
  } finally {
    preparing.value = false;
  }
};

// Профиль открывает договор сам, если пришли по кнопке «Прочитать и подписать» из плашки
defineExpose({ open });

const close = () => {
  visible.value = false;
  reset();
};

const backToText = () => {
  reset();
  showText();
};

const downloadDraft = () => downloadBytes(bytes, `${t("pages.profile.contract.title")}.pdf`, "application/pdf");

const view = async () => {
  try {
    await openBlob($axiosPlugin, `/joining_contract/${props.contract.signed.uuid}/file`);
  } catch {
    toast.error({ title: t("an_error_occurred") });
  }
};

// «.pdf» перед «.cms»: программы проверки называют извлечённый файл по имени без «.cms»
const downloadCms = async () => {
  try {
    const { data } = await $axiosPlugin.get(`/joining_contract/${props.contract.signed.uuid}/cms`, { responseType: "blob" });
    downloadBytes(data, `${t("pages.profile.contract.title")}.pdf.cms`, "application/pkcs7-mime");
  } catch {
    toast.error({ title: t("an_error_occurred") });
  }
};
</script>
