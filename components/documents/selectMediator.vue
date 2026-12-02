<template>
  <div class="custom-grid">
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
           (заблокирован, нет в реестре) — текст сервера -->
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

      <!-- Поиск скрыл выбранного медиатора — напоминаем, кто выбран -->
      <div v-if="selectedMediator && !selectedVisible" class="col-span-12">
        <p class="text-sm text-inactive mb-0">
          <i class="pi pi-check-circle mr-1 text-corp" aria-hidden="true"></i>
          {{ $t("pages.documents.mediator.select.selected", { name: fullName(selectedMediator) }) }}
        </p>
      </div>

      <div class="col-span-12">
        <div
          v-if="filteredMediators.length"
          class="mediator-list"
          role="radiogroup"
          :aria-label="$t('pages.documents.mediator.select.title')"
          :aria-invalid="errorMessage ? 'true' : null"
          :aria-describedby="errorMessage ? `${uid}-error` : null"
        >
          <label
            v-for="mediator in filteredMediators"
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
            <i class="pi pi-check-circle mediator-card-mark" aria-hidden="true"></i>
          </label>
        </div>

        <!-- Медиаторов нет совсем — или их скрыл поиск -->
        <p v-else class="text-inactive mb-0">
          {{
            mediators.length
              ? $t("nothing_was_found_for_your_query")
              : $t("pages.documents.mediator.select.empty")
          }}
        </p>
      </div>
    </template>
  </div>
</template>

<script setup>
import { computed, h, ref, toRefs, watch } from "vue";
import userAvatar from "../ui/userAvatar.vue";
import alert from "../ui/alert.vue";
import { uniqueId } from "../../utils/uniqueId";

const props = defineProps({
  errors: {
    type: Object,
    required: true,
  },
  mediators: {
    type: Array,
    required: true,
  },
  docData: {
    type: Object,
    required: true,
  },
});

const { errors, mediators, docData } = toRefs(props);
const { t } = useI18n();

// Договор уже подписан — медиатор в нём зафиксирован
const contractLocked = inject("contractLocked", ref(false));

const uid = uniqueId("mediator");
const SEARCH_THRESHOLD = 6;
const search = ref("");

const fullName = (m) => [m.last_name, m.first_name, m.given_name].filter(Boolean).join(" ");

// Поиск по ФИО и названиям объединения, без учёта регистра
const filteredMediators = computed(() => {
  const query = search.value.trim().toLocaleLowerCase();

  if (!query) return mediators.value;

  return mediators.value.filter((m) =>
    [fullName(m), m.association_name_short, m.association_name_full]
      .filter(Boolean)
      .some((text) => text.toLocaleLowerCase().includes(query)),
  );
});

const selectedMediator = computed(() =>
  mediators.value.find((m) => m.user_id === docData.value.mediator_id) || null,
);

// Выбранный медиатор виден в списке (не скрыт поиском)
const selectedVisible = computed(() =>
  filteredMediators.value.some((m) => m.user_id === docData.value.mediator_id),
);

// Медиатор выбран (например, в редактируемом соглашении), но среди доступных его нет:
// заблокирован или исключён из реестра
const selectedUnavailable = computed(
  () => Boolean(docData.value.mediator_id) && mediators.value.length > 0 && !selectedMediator.value,
);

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

// Текст карточки: ФИО, объединение (полное название — в подсказке), сертификат
const mediatorInfo = (componentProps) => {
  const m = componentProps.mediator;
  const association = m.association_name_short || m.association_name_full;

  return h("span", { class: "mediator-card-info" }, [
    h("span", { class: "mediator-card-name" }, fullName(m)),
    association
      ? h("span", { class: "mediator-card-association", title: m.association_name_full || null }, association)
      : null,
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
