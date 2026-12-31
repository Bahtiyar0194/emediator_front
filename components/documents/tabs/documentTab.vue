<template>
  <!-- На десктопе: PDF слева, справа сверху статус и действия, под ними подписанты
       (правая колонка той же высоты, что PDF, и прокручивается сама).
       На телефоне: статус и действия — сверху, чтобы «Подписать» было сразу видно,
       затем PDF без своей прокрутки, подписанты — под ним.
       Статус и подписанты известны сразу — PDF грузится только в своей области -->
  <div class="custom-grid lg:[--doc-viewer-h:max(300px,calc(80vh_-_140px))]">
    <div class="col-span-12 lg:col-span-8 order-2 lg:order-1">
      <!-- Файл ещё загружается -->
      <div v-if="pending" class="doc-pdf-placeholder">
        <loader
          :className="'overlay !relative'"
          :showPendingText="true"
          :pendingText="$t('pages.documents.view.loading')"
        />
      </div>

      <!-- Нет доступа к тексту — спокойное пояснение вместо PDF -->
      <div v-else-if="noAccess" class="doc-locked">
        <span class="doc-locked-icon" aria-hidden="true">
          <i class="ph ph-lock-simple"></i>
        </span>
        <p class="doc-locked-title">{{ $t(`pages.documents.tab.no_access.${props.type}.title`) }}</p>
        <p class="doc-locked-text">{{ $t(`pages.documents.tab.no_access.${props.type}.text`) }}</p>
      </div>

      <!-- Сбой загрузки — предлагаем повторить; статус и подписанты остаются на месте -->
      <alert v-else-if="loadFailed" :className="'danger'">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <p class="mb-0" role="alert">
            <b>{{ $t("pages.documents.view.load_error") }}</b>
          </p>
          <button type="button" class="btn btn-sm btn-light" @click="loadPdf">
            <i class="ph ph-arrows-clockwise"></i>
            {{ $t("pages.auth.sign.retry") }}
          </button>
        </div>
      </alert>

      <client-only v-else-if="pdfData">
        <div class="border-inactive !border-2 rounded-xl overflow-hidden">
          <!-- На телефоне без своей прокрутки (doc-scroll): страница листается целиком,
               без «ловушки» для пальца. Контейнер один и тот же — при смене раскладки
               просмотрщик не пересоздаётся -->
          <scrollFadeContainer :maxHeight="'var(--doc-viewer-h)'" :fadeSize="80" class="doc-scroll">
            <PdfViewer :source="pdfData" />
          </scrollFadeContainer>
        </div>
      </client-only>
    </div>

    <div class="col-span-12 lg:col-span-4 order-1 lg:order-2">
      <scrollFadeContainer :maxHeight="'var(--doc-viewer-h)'" :fadeSize="40" class="doc-side doc-scroll">
        <div class="doc-status" :class="statusInfo.className" role="status">
          <i class="ph" :class="statusInfo.icon" aria-hidden="true"></i>
          <div class="min-w-0">
            <p class="doc-status-title">{{ statusInfo.title }}</p>
            <p v-if="statusInfo.text" class="doc-status-text">{{ statusInfo.text }}</p>
          </div>
        </div>

        <!-- Свой договор медиации ещё не подписан — сначала его, затем соглашение -->
        <p v-if="showContractFirstHint" class="field-hint mt-3">
          <i class="ph ph-info" aria-hidden="true"></i>
          {{ $t("pages.documents.tab.contract_first") }}
        </p>

        <!-- Подпись медиатора завершает соглашение и списывает подпись из пакета —
             подписей нет: сначала пополнить пакет, затем подписать -->
        <div v-if="signBlockedByBilling" class="doc-no-signatures" role="alert">
          <p class="doc-no-signatures-title">
            <i class="ph ph-warning" aria-hidden="true"></i>
            {{ $t("billing.sign_blocked.title") }}
          </p>
          <p class="doc-no-signatures-text">{{ $t("billing.sign_blocked.text") }}</p>
          <button
            v-if="props.openSignaturesModal"
            type="button"
            class="btn btn-primary btn-sm"
            @click="props.openSignaturesModal()"
          >
            <i class="ph ph-wallet"></i>
            {{ $t("billing.banner.topup") }}
          </button>
        </div>

        <div class="btn-wrap mt-3">
          <!-- Пока файл грузится — кнопка видна, но неактивна: подписывают прочитанный документ.
               Файл не загрузился — подписывать нечего -->
          <button
            v-if="canSign && !loadFailed && !signBlockedByBilling"
            type="button"
            class="btn btn-success"
            :disabled="pending"
            :aria-busy="pending ? 'true' : null"
            @click="props.openSignModal(props.type)"
          >
            <i class="ph" :class="pending ? 'ph-spin ph-spinner-gap' : 'ph-note-pencil'"></i>
            {{ $t("pages.documents.sign." + props.type) }}
          </button>

          <!-- Проверить можно уже первую подпись, не дожидаясь всех -->
          <button
            v-if="canVerify && !noAccess"
            type="button"
            class="btn btn-light"
            @click="props.openVerifySignModal(props.type)"
          >
            <i class="ph ph-seal-check"></i>
            {{ $t("pages.documents.sign.verify.title") }}
          </button>

          <button v-if="canEdit" type="button" class="btn btn-light" @click="props.openModal('edit')">
            <i class="ph ph-pencil-simple"></i>
            {{ $t("edit") }}
          </button>

          <button v-if="pdfBytes" type="button" class="btn btn-light" @click="downloadPdf">
            <i class="ph ph-download-simple"></i>
            {{ $t("download_pdf") }}
          </button>
        </div>

        <signPartiesList
          v-if="isDesktop"
          class="mt-6"
          :parties="parties"
          :partyNumbers="partyNumbers"
        />
      </scrollFadeContainer>
    </div>

    <!-- Телефон: подписанты — под документом, а не между статусом и PDF -->
    <signPartiesList
      v-if="!isDesktop"
      class="col-span-12 order-3"
      :parties="parties"
      :partyNumbers="partyNumbers"
    />
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import signPartiesList from "../signPartiesList.vue";
import scrollFadeContainer from "../../ui/scrollFadeContainer.vue";
// Просмотр PDF — отдельным файлом, только когда документ открыли (pdf.js ~2,7 МБ)
import { PdfViewer, loadPdfViewer } from "../../../utils/pdfViewer";
import loader from "../../ui/loader.vue";
import { signerOf, signerNames } from "../../../utils/signers";
import alert from "../../ui/alert.vue";
import { isChunkLoadError } from "../../../utils/chunkError";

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
const loadFailed = computed(() => loadError.value === "failed");

// Раскладка: десктоп (подписанты в правой колонке) или телефон (подписанты под PDF).
// Прокрутку колонок переключает CSS (doc-scroll), здесь — только место списка подписантов.
// Без matchMedia (SSR) — десктоп
const isDesktop = ref(true);
let desktopMedia = null;

const syncLayout = () => {
  isDesktop.value = Boolean(desktopMedia?.matches);
};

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
  // Для вкладки соглашения: договор медиации этого соглашения (для подсказки
  // «сначала подпишите договор», если в нём осталась подпись текущего пользователя)
  contract: {
    type: Object,
    default: null,
  },
  // Платное соглашение, а в пакете медиатора нет подписей: подписать за медиатора нельзя
  noSignatures: {
    type: Boolean,
    default: false,
  },
  openSignaturesModal: {
    type: Function,
    default: null,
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

// Перечень подписантов: «Иванов И., Петров П. и ещё 4»
const namesOf = (list) =>
  signerNames(list, (count) => t("pages.documents.tab.status.and_more", { count }));

const isSigned = (party) => Boolean(party.sigex_sign_id);

const parties = computed(() => props.document.parties || []);

// «Сторона N» без учёта медиатора — как в тексте документа
const partyNumbers = computed(() => {
  let count = 0;
  return parties.value.map((party) => (party.is_mediator === 1 ? null : ++count));
});

const isMine = (party) => Boolean(authUser.value?.iin) && signerOf(party).iin === authUser.value.iin;

// Стороны, за которые подписывает текущий пользователь
const myParties = computed(() => parties.value.filter(isMine));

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

// Медиатору нечем подписать соглашение (его подпись завершает документ и стоит подпись из пакета)
const signBlockedByBilling = computed(
  () =>
    props.type === "agreement" &&
    props.noSignatures &&
    canSign.value &&
    myParties.value.some((party) => party.is_mediator === 1 && !isSigned(party)),
);

// Проверить подписи можно, как только есть хоть одна
const canVerify = computed(() => parties.value.some(isSigned));

const canEdit = computed(
  () => props.isInitiator && props.editable && unsignedParties.value.length > 0,
);

// Подсказка — только тому, у кого в договоре осталась своя подпись
// (а не всем, пока договор не подписан полностью)
const showContractFirstHint = computed(
  () =>
    props.type === "agreement" &&
    canSign.value &&
    (props.contract?.parties || []).some((party) => isMine(party) && !isSigned(party)),
);

const formatDay = (value) =>
  value ? new Date(value).toLocaleDateString(localeProperties.value.code === "kk" ? "kk-KZ" : "ru-RU") : "";

// Что сейчас с документом — для текущего пользователя
const statusInfo = computed(() => {
  if (!unsignedParties.value.length) {
    return {
      icon: "ph-check-circle",
      className: "done",
      title: t("pages.documents.tab.status.all_signed"),
      text: "",
    };
  }

  // Медиатор ждёт стороны — когда сможет подписать и кого ждём (без него самого)
  if (mediatorWaiting.value) {
    return {
      icon: "ph-clock",
      className: "",
      title: t("pages.documents.tab.status.mediator_last"),
      text: t("pages.documents.tab.status.mediator_waiting", { names: namesOf(othersUnsigned.value) }),
    };
  }

  // Нужна подпись — остальных, кто не подписал, называем без самого пользователя
  if (canSign.value) {
    const others = unsignedParties.value.filter((party) => !isMine(party));

    return {
      icon: "ph-note-pencil",
      className: "action",
      title: t("pages.documents.tab.status.your_turn"),
      text: others.length
        ? t("pages.documents.tab.status.others_waiting", { names: namesOf(others) })
        : "",
    };
  }

  const mySignedAt = myParties.value.map((party) => party.signed_at).filter(Boolean).sort().pop();

  return {
    icon: "ph-clock",
    className: "",
    title: mySignedAt
      ? t("pages.documents.tab.status.you_signed", { date: formatDay(mySignedAt) })
      : t("pages.documents.tab.status.in_progress"),
    text: t("pages.documents.tab.status.waiting", { names: namesOf(unsignedParties.value) }),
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
    // Настоящая причина — в консоль, на экране — понятное сообщение
    console.error("[documentTab] PDF load failed:", error);

    // Просмотрщик не подгрузился, потому что вкладка открыта со старой сборкой
    // (после выкладки): повтор не поможет — перезагружаем страницу. Открытое
    // соглашение — в адресе (?open=…), окно откроется снова. Защита от цикла —
    // внутри reloadNuxtApp: тот же адрес второй раз за 10 секунд не перезагружается
    if (isChunkLoadError(error)) reloadNuxtApp();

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

onMounted(() => {
  desktopMedia = window.matchMedia?.("(min-width: 1024px)") || null;
  syncLayout();
  // Старый Safari (до 14) знает только addListener
  if (desktopMedia?.addEventListener) desktopMedia.addEventListener("change", syncLayout);
  else desktopMedia?.addListener?.(syncLayout);

  loadPdf();
});

onBeforeUnmount(() => {
  if (desktopMedia?.removeEventListener) desktopMedia.removeEventListener("change", syncLayout);
  else desktopMedia?.removeListener?.(syncLayout);
  pdfData.value = null;
  pdfBytes.value = null;
});
</script>
