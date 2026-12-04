<template>
  <div class="py-8" v-if="pending">
    <loader
      :className="'overlay !relative'"
      :showPendingText="true"
      :pendingText="$t('pages.documents.view.loading')"
    />
  </div>

  <!-- Не загрузилось: нет доступа — объясняем; сбой — предлагаем повторить -->
  <alert v-else-if="loadError" :className="loadError === 'forbidden' ? 'primary' : 'danger'">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <p class="mb-0" role="alert">
        <b>{{
          loadError === "forbidden"
            ? $t("pages.documents.view.access_denied")
            : $t("pages.documents.view.load_error")
        }}</b>
      </p>
      <button
        v-if="loadError !== 'forbidden'"
        type="button"
        class="btn btn-sm btn-light"
        @click="loadPdf"
      >
        <i class="pi pi-refresh"></i>
        {{ $t("pages.auth.sign.retry") }}
      </button>
    </div>
  </alert>

  <!-- На десктопе: PDF слева, справа сверху действия, под ними стороны.
       На телефоне действия — над PDF, чтобы «Подписать» было сразу видно -->
  <div v-else-if="pdfData" class="custom-grid lg:grid-rows-[auto_1fr]">
    <div class="col-span-12 lg:col-span-8 lg:row-span-2 order-2 lg:order-1">
      <client-only>
        <div
          class="border-inactive !border-2 rounded-xl overflow-hidden [--doc-viewer-h:55vh] lg:[--doc-viewer-h:max(300px,calc(80vh_-_140px))]"
        >
          <scrollFadeContainer :maxHeight="'var(--doc-viewer-h)'" :fadeSize="80">
            <VuePdfEmbed :source="pdfData" />
          </scrollFadeContainer>
        </div>
      </client-only>
    </div>

    <!-- Состояние подписания и действия -->
    <div class="col-span-12 lg:col-span-4 order-1 lg:order-2">
      <div class="doc-status" :class="statusInfo.className" role="status">
        <i class="pi" :class="statusInfo.icon" aria-hidden="true"></i>
        <div class="min-w-0">
          <p class="doc-status-title">{{ statusInfo.title }}</p>
          <p v-if="statusInfo.text" class="doc-status-text">{{ statusInfo.text }}</p>
        </div>
      </div>

      <!-- Соглашение подписывают после договора медиации -->
      <p v-if="showContractFirstHint" class="field-hint mt-3">
        <i class="pi pi-info-circle" aria-hidden="true"></i>
        {{ $t("pages.documents.tab.contract_first") }}
      </p>

      <div class="btn-wrap mt-3">
        <button
          v-if="canSign"
          type="button"
          class="btn btn-success"
          @click="props.openSignModal(props.type)"
        >
          <i class="pi pi-pen-to-square"></i>
          {{ $t("pages.documents.sign." + props.type) }}
        </button>

        <button
          v-if="canVerify"
          type="button"
          class="btn btn-light"
          @click="props.openVerifySignModal(props.type)"
        >
          <i class="pi pi-verified"></i>
          {{ $t("pages.documents.sign.verify.title") }}
        </button>

        <button v-if="canEdit" type="button" class="btn btn-light" @click="props.openModal('edit')">
          <i class="pi pi-pencil"></i>
          {{ $t("edit") }}
        </button>

        <button type="button" class="btn btn-light" @click="downloadPdf">
          <i class="pi pi-download"></i>
          {{ $t("download_pdf") }}
        </button>
      </div>
    </div>

    <div class="col-span-12 lg:col-span-4 order-3">
      <h3 class="text-inactive text-base font-normal mb-3">
        {{ $t("pages.documents.parties") }}:
        <b>{{ props.document.parties.length }}</b>
      </h3>
      <ul class="sign-card-list">
        <userSignCard
          v-for="(party, partyIndex) in props.document.parties"
          :key="partyIndex"
          :party="party"
          :partyIndex="partyIndex"
          :number="partyNumbers[partyIndex]"
        />
      </ul>
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import userSignCard from "../userSignCard.vue";
import scrollFadeContainer from "../../ui/scrollFadeContainer.vue";
import VuePdfEmbed from "vue-pdf-embed";
import loader from "../../ui/loader.vue";
import alert from "../../ui/alert.vue";

const { $axiosPlugin } = useNuxtApp();
const config = useRuntimeConfig();
const authUser = useSanctumUser();
const toast = useToast();
const { t, localeProperties } = useI18n();

const pdfData = ref(null);
// Копия файла для скачивания: просмотрщик PDF может забрать (detach) свой буфер
const pdfBytes = ref(null);
const pending = ref(true);
// forbidden — нет доступа (403), failed — сбой загрузки
const loadError = ref(null);

const props = defineProps({
  type: {
    type: String,
    required: true,
  },
  document: {
    type: Object,
    required: true,
  },
  // false — редактирование запрещено независимо от подписей этого документа
  // (например, соглашение уже подписано всеми сторонами)
  editable: {
    type: Boolean,
    default: true,
  },
  // Редактировать может только инициатор соглашения
  isInitiator: {
    type: Boolean,
    default: false,
  },
  // Для вкладки соглашения: договор медиации уже подписан всеми
  contractSigned: {
    type: Boolean,
    default: true,
  },
  // Название и дата для имени скачиваемого файла
  fileTitle: {
    type: String,
    default: "",
  },
  createdAt: {
    type: String,
    default: "",
  },
  openModal: {
    type: Function,
    required: true,
  },
  openSignModal: {
    type: Function,
    required: true,
  },
  openVerifySignModal: {
    type: Function,
    required: true,
  },
});

/* ---------- Кто подписывает ---------- */

// За сторону подписывает представитель, если он включён, иначе — сама сторона (как на сервере)
const signerOf = (party) =>
  party.data?.attorney?.includes === true && party.data.attorney.person
    ? party.data.attorney.person
    : party;

const fullName = (person) =>
  [person?.last_name, person?.first_name, person?.given_name].filter(Boolean).join(" ");

const isSigned = (party) => Boolean(party.sigex_sign_id);

const parties = computed(() => props.document.parties || []);

// «Сторона N» без учёта медиатора — как в тексте документа
const partyNumbers = computed(() => {
  let count = 0;
  return parties.value.map((party) => (party.is_mediator === 1 ? null : ++count));
});

// Стороны, за которые подписывает текущий пользователь
const myParties = computed(() =>
  parties.value.filter((party) => authUser.value?.iin && signerOf(party).iin === authUser.value.iin),
);

const unsignedParties = computed(() => parties.value.filter((party) => !isSigned(party)));

const canSign = computed(() => myParties.value.some((party) => !isSigned(party)));

const canVerify = computed(() => parties.value.length > 0 && unsignedParties.value.length === 0);

const canEdit = computed(
  () => props.isInitiator && props.editable && unsignedParties.value.length > 0,
);

const showContractFirstHint = computed(
  () => props.type === "agreement" && !props.contractSigned && canSign.value,
);

const formatDay = (value) =>
  value ? new Date(value).toLocaleDateString(localeProperties.value.code === "kk" ? "kk-KZ" : "ru-RU") : "";

// Что сейчас с документом — для текущего пользователя
const statusInfo = computed(() => {
  const waiting = [...new Set(unsignedParties.value.map((party) => fullName(signerOf(party))))]
    .filter(Boolean)
    .join(", ");

  if (!unsignedParties.value.length) {
    return {
      icon: "pi-check-circle",
      className: "done",
      title: t("pages.documents.tab.status.all_signed"),
      text: "",
    };
  }

  if (canSign.value) {
    return {
      icon: "pi-pen-to-square",
      className: "action",
      title: t("pages.documents.tab.status.your_turn"),
      text: t("pages.documents.tab.status.waiting", { names: waiting }),
    };
  }

  const mySignedAt = myParties.value.map((party) => party.signed_at).filter(Boolean).sort().pop();

  return {
    icon: "pi-clock",
    className: "",
    title: mySignedAt
      ? t("pages.documents.tab.status.you_signed", { date: formatDay(mySignedAt) })
      : t("pages.documents.tab.status.in_progress"),
    text: t("pages.documents.tab.status.waiting", { names: waiting }),
  };
});

/* ---------- PDF ---------- */

const loadPdf = async () => {
  pending.value = true;
  loadError.value = null;

  try {
    const response = await $axiosPlugin.get(
      `${config.public.apiBase}/document/get_file/${props.type}/signed/${props.document.uuid}`,
      { responseType: "arraybuffer" },
    );

    pdfBytes.value = response.data.slice(0);
    pdfData.value = response.data;
  } catch (error) {
    loadError.value = error?.response?.status === 403 ? "forbidden" : "failed";
  } finally {
    pending.value = false;
  }
};

// Имя файла — по названию и дате, а не uuid
const fileName = () => {
  const base = [props.fileTitle, formatDay(props.createdAt)].filter(Boolean).join(" ");
  const safe = base.replace(/[\\/:*?"<>|]+/g, "").replace(/\s+/g, " ").trim();
  return `${safe || props.document.uuid}.pdf`;
};

// Скачиваем уже загруженный файл — без второго запроса
const downloadPdf = () => {
  try {
    const url = URL.createObjectURL(new Blob([pdfBytes.value], { type: "application/pdf" }));
    const link = document.createElement("a");

    link.href = url;
    link.download = fileName();
    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (error) {
    toast.error({ title: t("pages.documents.view.download_error") });
  }
};

onMounted(loadPdf);

onBeforeUnmount(() => {
  pdfData.value = null;
  pdfBytes.value = null;
});
</script>
