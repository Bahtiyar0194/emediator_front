<template>
  <div class="custom-grid">
    <!-- Зачем этот шаг: медиатор — сторона договора медиации и ведёт процедуру -->
    <div class="col-span-12">
      <p class="field-hint">
        <i class="pi pi-info-circle" aria-hidden="true"></i>
        {{ $t("pages.documents.mediator.select.hint") }}
      </p>
    </div>

    <!-- Договор подписан — медиатор зафиксирован: показываем его карточкой, без выбора -->
    <template v-if="contractLocked">
      <div class="col-span-12">
        <div v-if="selectedMediator" class="mediator-card selected locked">
          <userAvatar :padding="0" :className="'w-12 h-12 text-base'" :user="selectedMediator" />
          <mediatorInfo :mediator="selectedMediator" />
          <i class="pi pi-lock mediator-card-mark" aria-hidden="true"></i>
        </div>
        <p class="text-sm text-inactive mb-0 mt-2">
          <i class="pi pi-lock mr-1" aria-hidden="true"></i>
          {{ $t("pages.documents.contract.locked.mediator") }}
        </p>
      </div>
    </template>

    <!-- Справочники ещё грузятся — заглушки вместо «нет медиаторов» -->
    <div v-else-if="loading" class="col-span-12">
      <div class="mediator-list" aria-busy="true">
        <div v-for="n in 4" :key="n" class="mediator-card locked">
          <span class="skeleton w-12 h-12 !rounded-full shrink-0"></span>
          <span class="flex flex-col gap-2 flex-1">
            <span class="skeleton h-4 w-3/4"></span>
            <span class="skeleton h-3 w-1/2"></span>
          </span>
        </div>
      </div>
    </div>

    <template v-else>
      <!-- Поиск — когда медиаторов больше, чем помещается на экран без прокрутки -->
      <div v-if="mediators.length > SEARCH_THRESHOLD" class="col-span-12">
        <div class="form-group-border active">
          <i class="pi pi-search" aria-hidden="true"></i>
          <input
            :id="`${uid}-search`"
            v-model="search"
            type="search"
            autocomplete="off"
            placeholder=" "
          />
          <label :for="`${uid}-search`">{{ $t("pages.documents.mediator.select.search") }}</label>
        </div>
      </div>

      <!-- Ошибка выбора: не выбран — «Выберите медиатора»; выбран, но отклонён сервером
           (заблокирован, нет в реестре, сторона соглашения) — текст сервера -->
      <div v-if="errorMessage" class="col-span-12">
        <alert :className="'danger'">
          <p :id="`${uid}-error`" class="mb-0" role="alert">
            <i class="pi pi-exclamation-circle mr-1" aria-hidden="true"></i>
            {{ errorMessage }}
          </p>
        </alert>
      </div>

      <!-- Ранее выбранного медиатора больше нет среди доступных (при редактировании) -->
      <div v-else-if="selectedUnavailable" class="col-span-12">
        <alert :className="'light'">
          <p class="mb-0">
            <i class="pi pi-exclamation-triangle mr-1 text-warning" aria-hidden="true"></i>
            {{ $t("pages.documents.mediator.select.unavailable") }}
          </p>
        </alert>
      </div>

      <!-- Кто выбран — всегда над списком: выбранный может быть далеко внизу или скрыт поиском -->
      <div v-if="selectedMediator" class="col-span-12">
        <p class="mediator-selected" role="status">
          <i class="pi pi-check-circle" aria-hidden="true"></i>
          {{ $t("pages.documents.mediator.select.selected", { name: fullName(selectedMediator) }) }}
        </p>
      </div>

      <div class="col-span-12">
        <template v-if="filteredMediators.length">
        <div
          class="mediator-list"
          role="radiogroup"
          :aria-label="$t('pages.documents.mediator.select.title')"
          :aria-invalid="errorMessage ? 'true' : null"
          :aria-describedby="errorMessage ? `${uid}-error` : null"
        >
          <label
            v-for="mediator in visibleMediators"
            :key="mediator.user_id"
            class="mediator-card"
            :class="{ selected: mediator.user_id === docData.mediator_id }"
          >
            <input
              v-model.number="docData.mediator_id"
              type="radio"
              class="sr-only"
              :name="`${uid}-mediator`"
              :value="mediator.user_id"
            />
            <userAvatar :padding="0" :className="'w-12 h-12 text-base'" :user="mediator" />
            <mediatorInfo :mediator="mediator" />
            <!-- Пустой кружок у всех — видно, что карточку можно выбрать -->
            <i
              class="pi mediator-card-mark"
              :class="mediator.user_id === docData.mediator_id ? 'pi-check-circle' : 'pi-circle'"
              aria-hidden="true"
            ></i>
          </label>
        </div>

        <!-- Без поиска — порциями: медиаторов могут быть сотни. При поиске видны все совпадения -->
        <div v-if="hiddenCount > 0" class="flex flex-wrap items-center gap-3 mt-3">
          <button type="button" class="btn btn-light btn-sm" @click="showMore">
            <i class="pi pi-angle-down"></i>
            {{ $t("pages.documents.mediator.select.show_more", { count: Math.min(hiddenCount, PAGE_SIZE) }) }}
          </button>
          <span class="text-sm text-inactive">
            {{ $t("pages.documents.mediator.select.shown", { shown: visibleMediators.length, total: filteredMediators.length }) }}
          </span>
        </div>
        </template>

        <!-- Поиск ничего не нашёл -->
        <div v-else-if="mediators.length" class="flex flex-wrap items-center gap-3">
          <p class="text-inactive mb-0">{{ $t("nothing_was_found_for_your_query") }}</p>
          <button type="button" class="btn btn-sm btn-light" @click="search = ''">
            <i class="pi pi-times"></i>
            {{ $t("pages.documents.mediator.select.reset_search") }}
          </button>
        </div>

        <!-- Медиаторов нет совсем — куда обратиться -->
        <alert v-else :className="'light'">
          <p class="mb-1">{{ $t("pages.documents.mediator.select.empty") }}</p>
          <p class="mb-0 text-sm">
            <a :href="`mailto:${$contacts.email}`">{{ $contacts.email }}</a>
            ·
            <a :href="`tel:${$contacts.phone}`">{{ $contacts.phone_format }}</a>
          </p>
        </alert>
      </div>
    </template>
  </div>
</template>

<script setup>
import { computed, h, onMounted, ref, toRefs, unref, watch } from "vue";
import userAvatar from "../ui/userAvatar.vue";
import alert from "../ui/alert.vue";
import { uniqueId } from "../../utils/uniqueId";

const props = defineProps({
  errors: {
    type: Object,
    required: true,
  },
  mediators: {
    type: [Array, Object],
    required: true,
  },
  docData: {
    type: Object,
    required: true,
  },
  // Справочники (и список медиаторов) ещё загружаются
  loading: {
    type: [Boolean, Object],
    default: false,
  },
});

const { errors, docData } = toRefs(props);
const { t } = useI18n();
const authUser = useSanctumUser();

const loading = computed(() => Boolean(unref(props.loading)));

// Договор уже подписан — медиатор в нём зафиксирован
const contractLocked = inject("contractLocked", ref(false));

const uid = uniqueId("mediator");
const SEARCH_THRESHOLD = 6;
const search = ref("");

const fullName = (m) => [m.last_name, m.first_name, m.given_name].filter(Boolean).join(" ");

const isMe = (m) => Boolean(authUser.value?.user_id) && m.user_id === authUser.value.user_id;

const initialMediatorId = docData.value.mediator_id;

// Текущий пользователь-медиатор — первым: чаще всего процедуру ведёт он сам
const mediators = computed(() => {
  // on_hold — не подписал в срок договор с E-Mediator: другим не предлагаем, кроме уже начатого соглашения
  const list = (unref(props.mediators) || []).filter((m) => !m.on_hold || isMe(m) || m.user_id === initialMediatorId);
  const me = list.find(isMe);
  return me ? [me, ...list.filter((m) => m !== me)] : list;
});

// Строка поиска каждого медиатора — один раз при загрузке списка, а не на каждую букву:
// ФИО, объединение (кратко и полностью) и номер сертификата в нижнем регистре
const searchIndex = computed(
  () =>
    new Map(
      mediators.value.map((m) => [
        m,
        [fullName(m), m.association_name_short, m.association_name_full, m.cert_num]
          .filter(Boolean)
          .join(" ")
          .toLocaleLowerCase(),
      ]),
    ),
);

// Поиск по ФИО, объединению и номеру сертификата, без учёта регистра
const filteredMediators = computed(() => {
  const query = search.value.trim().toLocaleLowerCase();

  if (!query) return mediators.value;

  return mediators.value.filter((m) => searchIndex.value.get(m)?.includes(query));
});

// Без поиска показываем порциями — карточки сотен медиаторов сразу тяжелы для старых телефонов
const PAGE_SIZE = 30;
const visibleCount = ref(PAGE_SIZE);

const visibleMediators = computed(() =>
  search.value.trim() ? filteredMediators.value : filteredMediators.value.slice(0, visibleCount.value),
);

const hiddenCount = computed(() => filteredMediators.value.length - visibleMediators.value.length);

const showMore = () => {
  visibleCount.value += PAGE_SIZE;
};

const selectedMediator = computed(() =>
  mediators.value.find((m) => m.user_id === docData.value.mediator_id) || null,
);

// Медиатор выбран (например, в редактируемом соглашении), но среди доступных его нет:
// заблокирован или исключён из реестра
const selectedUnavailable = computed(
  () => Boolean(docData.value.mediator_id) && mediators.value.length > 0 && !selectedMediator.value,
);

// Медиатор создаёт соглашение — сразу выбираем его самого (выбор можно сменить)
const preselectMe = () => {
  if (docData.value.mediator_id || contractLocked.value) return;

  const me = mediators.value.find(isMe);
  if (me) docData.value.mediator_id = me.user_id;
};

onMounted(preselectMe);
watch(() => unref(props.mediators), preselectMe);

// Выбрали другого медиатора — прежняя ошибка к нему не относится (сервер проверит заново
// на «Далее»). Иначе после «Выберите медиатора» и выбора остаётся «Заполните поле…».
watch(
  () => docData.value.mediator_id,
  () => {
    if (errors.value?.mediator_id) {
      delete errors.value.mediator_id;
    }
  },
);

const errorMessage = computed(() => {
  const serverErrors = errors.value?.mediator_id;

  if (!serverErrors) return null;

  return docData.value.mediator_id
    ? serverErrors[0]
    : t("pages.documents.mediator.select.required");
});

const formatDate = (value) => {
  if (!value) return "";
  const [year, month, day] = String(value).slice(0, 10).split("-");

  return day && month && year ? `${day}.${month}.${year}` : value;
};

// Текст карточки: ФИО (и «Вы»), объединение — коротко и полностью, сертификат
const mediatorInfo = (componentProps) => {
  const m = componentProps.mediator;
  const short = m.association_name_short;
  const full = m.association_name_full;

  return h("span", { class: "mediator-card-info" }, [
    h("span", { class: "mediator-card-name" }, [
      fullName(m),
      isMe(m) ? h("span", { class: "mediator-card-me" }, t("pages.documents.sign_card.you")) : null,
    ]),
    short || full ? h("span", { class: "mediator-card-association" }, short || full) : null,
    // Полное название — отдельной строкой (не только в подсказке): видно на телефоне и с клавиатуры
    short && full && full !== short ? h("span", { class: "mediator-card-association-full" }, full) : null,
    m.cert_num
      ? h(
          "span",
          { class: "mediator-card-cert" },
          t("pages.documents.mediator.select.cert", { num: m.cert_num, date: formatDate(m.cert_date) }),
        )
      : null,
  ]);
};
mediatorInfo.props = ["mediator"];
</script>
