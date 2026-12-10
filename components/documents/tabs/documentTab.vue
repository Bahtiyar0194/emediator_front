<template>
  <div class="py-8" v-if="pending">
    <loader
      :className="'overlay !relative'"
      :showPendingText="true"
      :pendingText="$t('pages.documents.view.loading')"
    />
  </div>

  <!-- Сбой загрузки — предлагаем повторить -->
  <alert v-else-if="loadError === 'failed'" :className="'danger'">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <p class="mb-0" role="alert">
        <b>{{ $t("pages.documents.view.load_error") }}</b>
      </p>
      <button type="button" class="btn btn-sm btn-light" @click="loadPdf">
        <i class="pi pi-refresh"></i>
        {{ $t("pages.auth.sign.retry") }}
      </button>
    </div>
  </alert>

  <!-- На десктопе: PDF слева, справа сверху действия, под ними стороны.
       На телефоне действия — над PDF, чтобы «Подписать» было сразу видно.
       Нет доступа к тексту — вместо PDF спокойное пояснение, стороны и статус остаются -->
  <!-- Высоты: PDF — от экрана; правая колонка на десктопе той же высоты и прокручивается сама,
       на телефоне — без своей прокрутки, над PDF -->
  <div
    v-else-if="pdfData || noAccess"
    class="custom-grid [--doc-viewer-h:55vh] lg:[--doc-viewer-h:max(300px,calc(80vh_-_140px))] [--doc-side-h:none] lg:[--doc-side-h:var(--doc-viewer-h)]"
  >
    <div class="col-span-12 lg:col-span-8 order-2 lg:order-1">
      <div v-if="noAccess" class="doc-locked">
        <span class="doc-locked-icon" aria-hidden="true">
          <i class="pi pi-lock"></i>
        </span>
        <p class="doc-locked-title">{{ $t(`pages.documents.tab.no_access.${props.type}.title`) }}</p>
        <p class="doc-locked-text">{{ $t(`pages.documents.tab.no_access.${props.type}.text`) }}</p>
      </div>

      <client-only v-else>
        <div class="border-inactive !border-2 rounded-xl overflow-hidden">
          <scrollFadeContainer :maxHeight="'var(--doc-viewer-h)'" :fadeSize="80">
            <PdfViewer :source="pdfData" />
          </scrollFadeContainer>
        </div>
      </client-only>
    </div>

    <!-- Состояние подписания, действия и стороны — одной колонкой с прокруткой -->
    <div class="col-span-12 lg:col-span-4 order-1 lg:order-2">
      <scrollFadeContainer :maxHeight="'var(--doc-side-h)'" :fadeSize="40" class="doc-side">
      <div class="doc-status" :class="statusInfo.className" role="status">
        <i class="pi" :class="statusInfo.icon" aria-hidden="true"></i>
        <div class="min-w-0">
          <p class="doc-status-title">{{ statusInfo.title }}</p>
          <p v-if="statusInfo.text" class="doc-status-text">{{ statusInfo.text }}</p>
        </div>
      </div>

      <!-- Медиатор подписывает последним — после всех сторон -->
      <p v-if="mediatorWaiting" class="field-hint mt-3">
        <i class="pi pi-info-circle" aria-hidden="true"></i>
        {{ $t("pages.documents.tab.mediator_last") }}
      </p>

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
          v-if="canVerify && !noAccess"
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

        <button v-if="pdfBytes" type="button" class="btn btn-light" @click="downloadPdf">
          <i class="pi pi-download"></i>
          {{ $t("download_pdf") }}
        </button>
      </div>

      <h3 class="text-inactive text-base font-normal mt-6 mb-3">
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
      </scrollFadeContainer>
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import userSignCard from "../userSignCard.vue";
import scrollFadeContainer from "../../ui/scrollFadeContainer.vue";
// Просмотр PDF — отдельным файлом, только когда документ открыли (pdf.js ~2,7 МБ)
import { PdfViewer, loadPdfViewer } from "../../../utils/pdfViewer";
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
const noAccess = computed(() => loadError.value === "forbidden");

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

// Медиатор подписывает последним (как на сервере): пока не подписала хоть одна сторона,
// подписант которой — не он сам, подписать за медиатора нельзя
const othersUnsigned = computed(() =>
  unsignedParties.value.filter(
    (party) => party.is_mediator !== 1 && signerOf(party).iin !== authUser.value?.iin,
  ),
);

const mediatorWaiting = computed(
  () =>
    myParties.value.some((party) => party.is_mediator === 1 && !isSigned(party)) &&
    othersUnsigned.value.length > 0,
);

const canSign = computed(
  () => !mediatorWaiting.value && myParties.value.some((party) => !isSigned(party)),
);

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

  // Медиатор ждёт стороны — называем тех, кого ждём (без него самого)
  if (mediatorWaiting.value) {
    const others = [...new Set(othersUnsigned.value.map((party) => fullName(signerOf(party))))]
      .filter(Boolean)
      .join(", ");

    return {
      icon: "pi-clock",
      className: "",
      title: t("pages.documents.tab.status.mediator_last"),
      text: t("pages.documents.tab.status.waiting", { names: others }),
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
    // Файл и просмотрщик грузятся параллельно — просмотрщик не добавляет ожидания
    const [response] = await Promise.all([
      $axiosPlugin.get(
        `${config.public.apiBase}/document/get_file/${props.type}/signed/${props.document.uuid}`,
        { responseType: "arraybuffer" },
      ),
      loadPdfViewer(),
    ]);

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
