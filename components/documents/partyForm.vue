<template>
  <div
    class="card party-card"
    :class="{ removing: removing, 'party-card-new': highlight }"
    @animationend="onAnimationEnd"
  >
    <!-- Шапка: номер стороны, краткая сводка, участие в договоре, удаление -->
    <div class="party-card-head">
      <button
        type="button"
        class="party-card-toggle"
        :aria-expanded="collapsed ? 'false' : 'true'"
        :aria-controls="`${uid}-body`"
        :title="$t(collapsed ? 'pages.documents.party_card.expand' : 'pages.documents.party_card.collapse')"
        @click="collapsed = !collapsed"
      >
        <i
          class="pi pi-chevron-down party-card-chevron"
          :class="{ collapsed: collapsed }"
          aria-hidden="true"
        ></i>
        <span class="party-card-title">
          {{ $t("pages.documents.party") }} {{ props.partyIndex + 1 }}
        </span>
        <span class="party-card-summary">{{ summary }}</span>
        <span v-if="hasPartyErrors" class="party-card-error">
          <i class="pi pi-exclamation-circle" aria-hidden="true"></i>
          {{ $t("pages.documents.party_card.has_errors") }}
        </span>
      </button>

      <div class="party-card-actions">
        <!-- Участие в договоре медиации — на виду, а не в конце формы -->
        <label
          class="custom-checkbox"
          :class="{ 'opacity-60 pointer-events-none': contractLocked }"
          :title="contractLocked ? $t('pages.documents.contract.locked.short') : null"
        >
          <input
            type="checkbox"
            :disabled="contractLocked"
            :aria-describedby="contractHintId"
            v-model="party.data.contract.includes"
          />
          <span>{{ $t("pages.documents.contract.includes") }}</span>
        </label>

        <!-- Порядок сторон: от него зависят роли в тексте соглашения (Сторона-1, Сторона-2…) -->
        <div v-if="moveParty && docData.agreement_parties.length > 1" class="party-card-order">
          <button
            ref="moveUpButton"
            type="button"
            class="btn btn-light btn-sm btn-square"
            :disabled="props.partyIndex === 0 || removing"
            :aria-label="$t('pages.documents.party_card.move_up', { num: props.partyIndex + 1 })"
            :title="$t('pages.documents.party_card.move_up', { num: props.partyIndex + 1 })"
            @click="move(-1)"
          >
            <i class="pi pi-arrow-up"></i>
          </button>
          <button
            ref="moveDownButton"
            type="button"
            class="btn btn-light btn-sm btn-square"
            :disabled="props.partyIndex === docData.agreement_parties.length - 1 || removing"
            :aria-label="$t('pages.documents.party_card.move_down', { num: props.partyIndex + 1 })"
            :title="$t('pages.documents.party_card.move_down', { num: props.partyIndex + 1 })"
            @click="move(1)"
          >
            <i class="pi pi-arrow-down"></i>
          </button>
        </div>

        <button
          v-if="docData.agreement_parties.length > 2"
          type="button"
          class="btn btn-outline-danger btn-sm"
          :disabled="removing"
          @click="deleteParty()"
        >
          <i class="pi pi-trash"></i>
          {{ $t("delete") }}
        </button>
      </div>
    </div>

    <div v-show="!collapsed" :id="`${uid}-body`" class="p-5">
      <div class="custom-grid">
        <stepName :num="1" :title="$t('subject_type')" />

        <div class="col-span-12">
          <div class="btn-wrap">
            <label
              v-for="(type, typeIndex) in subjectTypes"
              :key="typeIndex"
              class="custom-radio-button success"
            >
              <input type="radio" v-model="party.data.is_legal" :value="type.legal" />
              <span><i class="pi pi-check"></i> {{ $t(type.title) }}</span>
            </label>
          </div>
        </div>

        <!-- Юрлицо: сначала организация, затем её руководитель -->
        <template v-if="isLegal">
          <stepName :num="2" :title="$t('legal_entity_data')" />

          <div class="col-span-12 sm:col-span-6 lg:col-span-4">
            <div class="form-group-border active">
              <i class="pi pi-id-card" aria-hidden="true"></i>
              <input
                :id="`${uid}-bin`"
                v-model="party.data.bin"
                v-mask="'############'"
                inputmode="numeric"
                autocomplete="off"
                placeholder=" "
                :aria-invalid="hasError(key('data.bin')) ? 'true' : null"
              />
              <label :for="`${uid}-bin`" :class="{ 'label-error': hasError(key('data.bin')) }">
                {{ errorText(key("data.bin"), party.data.bin, "form.bin") || $t("form.bin.title") }}
              </label>
            </div>
          </div>

          <div v-if="legalForms.length > 0" class="col-span-12 sm:col-span-6 lg:col-span-4">
            <div class="form-group-border select active label-active">
              <i class="pi pi-briefcase" aria-hidden="true"></i>
              <select
                :id="`${uid}-legal-form`"
                v-model.number="party.data.legal_form_id"
                :aria-invalid="hasError(key('data.legal_form_id')) ? 'true' : null"
              >
                <option disabled :value="null">{{ $t("form.select_legal_form") }}</option>
                <option
                  v-for="option in legalForms"
                  :key="option.legal_form_id"
                  :value="option.legal_form_id"
                >
                  {{ option.legal_form_name }}
                </option>
              </select>
              <label
                :for="`${uid}-legal-form`"
                :class="{ 'label-error': hasError(key('data.legal_form_id')) }"
              >
                {{
                  hasError(key("data.legal_form_id"))
                    ? $t("form.select_legal_form")
                    : $t("form.legal_form")
                }}
              </label>
            </div>
          </div>

          <div class="col-span-12 lg:col-span-4">
            <div class="form-group-border active">
              <i class="pi pi-building" aria-hidden="true"></i>
              <input
                :id="`${uid}-company-name`"
                v-model="party.data.company_name"
                type="text"
                placeholder=" "
                :aria-invalid="hasError(key('data.company_name')) ? 'true' : null"
              />
              <label
                :for="`${uid}-company-name`"
                :class="{ 'label-error': hasError(key('data.company_name')) }"
              >
                {{
                  errorText(key("data.company_name"), party.data.company_name, "form.company_name") ||
                  $t("form.company_name.title")
                }}
              </label>
            </div>
          </div>

          <p class="col-span-12 party-subtitle">
            <i class="pi pi-map-marker" aria-hidden="true"></i>
            {{ $t("organization_address") }}
          </p>

          <addressFields
            v-model:location="party.data.company_location"
            :locations="locations"
            :errors="errors"
            :errorPrefix="key('data.company_location')"
            kind="office"
          />

          <stepName :num="3" :title="$t('head_of_organization')" />
        </template>

        <stepName v-else :num="2" :title="$t('personal_data')" />

        <!-- Физлицо или руководитель юрлица; у руководителя рядом — должность -->
        <personFields
          :person="party"
          :locations="locations"
          :errors="errors"
          :errorPrefix="key('')"
          :iinLoading="lookupPending.party"
        >
          <template v-if="isLegal && posts.length > 0" #extra>
            <div class="col-span-12 lg:col-span-4">
              <div class="form-group-border select active label-active">
                <i class="pi pi-briefcase" aria-hidden="true"></i>
                <select
                  :id="`${uid}-post`"
                  v-model.number="party.data.post_type_id"
                  :aria-invalid="hasError(key('data.post_type_id')) ? 'true' : null"
                >
                  <option disabled :value="null">{{ $t("form.select_post") }}</option>
                  <option
                    v-for="option in posts"
                    :key="option.post_type_id"
                    :value="option.post_type_id"
                  >
                    {{ option.post_type_name }}
                  </option>
                </select>
                <label
                  :for="`${uid}-post`"
                  :class="{ 'label-error': hasError(key('data.post_type_id')) }"
                >
                  {{ hasError(key("data.post_type_id")) ? $t("form.select_post") : $t("form.post") }}
                </label>
              </div>
            </div>
          </template>
        </personFields>

        <!-- По ИИН найден человек, но введённые данные отличаются — спрашиваем, а не затираем -->
        <div v-if="lookup.party" class="col-span-12">
          <div class="undo-bar" role="status">
            <i class="pi pi-database text-corp" aria-hidden="true"></i>
            <span class="undo-bar-text">
              {{ $t("pages.documents.iin_search.conflict", { name: lookup.party.name }) }}
            </span>
            <button type="button" class="btn btn-sm btn-outline-primary" @click="applyLookup('party')">
              <i class="pi pi-download"></i>
              {{ $t("pages.documents.iin_search.apply") }}
            </button>
            <button type="button" class="btn btn-sm btn-light" @click="lookup.party = null">
              {{ $t("pages.documents.iin_search.keep") }}
            </button>
          </div>
        </div>

        <div class="col-span-12">
          <label class="custom-checkbox">
            <input type="checkbox" v-model="party.data.attorney.includes" />
            <span>{{ $t("form.attorney.is_available") }}</span>
          </label>
        </div>

        <template v-if="party.data.attorney.includes === true">
          <!-- Номер раздела без пропуска: у физлица нет раздела «Данные юрлица» -->
          <stepName :num="isLegal ? 4 : 3" :title="$t('form.attorney.title')" />

          <personFields
            :person="party.data.attorney.person"
            :locations="locations"
            :errors="errors"
            :errorPrefix="key('data.attorney.person')"
            :iinLoading="lookupPending.attorney"
          />

          <!-- По ИИН найден человек, но введённые данные отличаются — спрашиваем, а не затираем -->
          <div v-if="lookup.attorney" class="col-span-12">
            <div class="undo-bar" role="status">
              <i class="pi pi-database text-corp" aria-hidden="true"></i>
              <span class="undo-bar-text">
                {{ $t("pages.documents.iin_search.conflict", { name: lookup.attorney.name }) }}
              </span>
              <button type="button" class="btn btn-sm btn-outline-primary" @click="applyLookup('attorney')">
                <i class="pi pi-download"></i>
                {{ $t("pages.documents.iin_search.apply") }}
              </button>
              <button type="button" class="btn btn-sm btn-light" @click="lookup.attorney = null">
                {{ $t("pages.documents.iin_search.keep") }}
              </button>
            </div>
          </div>

          <div v-if="attorneyTypes.length > 0" class="col-span-12 lg:col-span-4">
            <div class="form-group-border select active label-active">
              <i class="pi pi-file" aria-hidden="true"></i>
              <select
                :id="`${uid}-attorney-type`"
                v-model.number="party.data.attorney.type_id"
                :aria-invalid="hasError(key('data.attorney.type_id')) ? 'true' : null"
              >
                <option disabled :value="null">{{ $t("form.attorney.type.required") }}</option>
                <option
                  v-for="option in attorneyTypes"
                  :key="option.attorney_type_id"
                  :value="option.attorney_type_id"
                >
                  {{ option.attorney_type_name }}
                </option>
              </select>
              <label
                :for="`${uid}-attorney-type`"
                :class="{ 'label-error': hasError(key('data.attorney.type_id')) }"
              >
                {{
                  hasError(key("data.attorney.type_id"))
                    ? $t("form.attorney.type.required")
                    : $t("form.attorney.type.title")
                }}
              </label>
            </div>
          </div>

          <div class="col-span-12 sm:col-span-6 lg:col-span-4">
            <div class="form-group-border active">
              <i class="pi pi-hashtag" aria-hidden="true"></i>
              <input
                :id="`${uid}-attorney-num`"
                v-model="party.data.attorney.num"
                type="text"
                placeholder=" "
                :aria-invalid="hasError(key('data.attorney.num')) ? 'true' : null"
              />
              <label
                :for="`${uid}-attorney-num`"
                :class="{ 'label-error': hasError(key('data.attorney.num')) }"
              >
                {{
                  errorText(key("data.attorney.num"), party.data.attorney.num, "form.attorney.num") ||
                  $t("form.attorney.num.title")
                }}
              </label>
            </div>
          </div>

          <div class="col-span-12 sm:col-span-6 lg:col-span-4">
            <div class="form-group-border active">
              <i class="pi pi-calendar" aria-hidden="true"></i>
              <input
                :id="`${uid}-attorney-date`"
                v-model="party.data.attorney.date"
                type="date"
                placeholder=" "
                :aria-invalid="hasError(key('data.attorney.date')) ? 'true' : null"
              />
              <label
                :for="`${uid}-attorney-date`"
                :class="{ 'label-error': hasError(key('data.attorney.date')) }"
              >
                {{
                  errorText(key("data.attorney.date"), party.data.attorney.date, "form.attorney.date") ||
                  $t("form.attorney.date.title")
                }}
              </label>
            </div>
          </div>
        </template>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, inject, nextTick, ref, toRefs, watch } from "vue";
import stepName from "../ui/stepName.vue";
import addressFields from "./addressFields.vue";
import personFields from "./personFields.vue";
import { useFieldError } from "../../composables/useFieldError";
import { uniqueId } from "../../utils/uniqueId";

// Договор уже подписан — состав его сторон не меняется
const contractLocked = inject("contractLocked", ref(false));

// Пояснение к галочке участия в договоре (выводит список сторон)
const contractHintId = inject("contractHintId", null);

const props = defineProps({
  errors: {
    type: Object,
    required: true,
  },
  locations: {
    type: Object,
    required: true,
  },
  legalForms: {
    type: Object,
    required: true,
  },
  posts: {
    type: Object,
    required: true,
  },
  attorneyTypes: {
    type: Object,
    required: true,
  },
  subjectTypes: {
    type: Object,
    required: true,
  },

  partyIndex: {
    type: Number,
    required: true,
  },

  docData: {
    type: Object,
    required: true,
  },

  getUserById: {
    type: Function,
    required: true,
  },

  // Сторона добавлена кнопкой «Добавить сторону» — коротко подсветить её
  highlightOnMount: {
    type: Boolean,
    default: false,
  },
});

const { errors, locations, legalForms, posts, attorneyTypes, subjectTypes, docData } =
  toRefs(props);

const { t } = useI18n();
const uid = uniqueId("party");
const { hasError, errorText } = useFieldError(errors);

// Сторона этой карточки — сам объект, а не номер: карточка привязана к стороне ключом,
// и при перестановке сторон номер меняется, а сторона остаётся той же
const ownParty = docData.value.agreement_parties[props.partyIndex];
const party = computed(() => ownParty);
const isLegal = computed(() => party.value?.data?.is_legal === true);

// Ключ ошибки поля этой стороны; key("") — префикс самой стороны
const key = (path) =>
  path ? `agreement_parties.${props.partyIndex}.${path}` : `agreement_parties.${props.partyIndex}`;

/* ---------- Шапка: сворачивание и сводка ---------- */

// Общее состояние из списка сторон (свернуть / развернуть все); без списка — своё
const partyCollapse = inject("partyCollapse", null);
const localCollapsed = ref(false);

const collapsed = computed({
  get: () => (partyCollapse ? partyCollapse.isCollapsed(party.value) : localCollapsed.value),
  set: (value) => {
    if (partyCollapse) {
      partyCollapse.set(party.value, value);
    } else {
      localCollapsed.value = value;
    }
  },
});

// «Иванов Иван · ИИН 900101300123»; у юрлица — название организации
const summary = computed(() => {
  const p = party.value;
  const name = isLegal.value && p?.data?.company_name
    ? p.data.company_name
    : [p?.last_name, p?.first_name].filter(Boolean).join(" ");
  const parts = [name, p?.iin ? `${t("form.iin.title")} ${p.iin}` : ""].filter(Boolean);

  return parts.length ? parts.join(" · ") : t("pages.documents.party_card.not_filled");
});

const hasPartyErrors = computed(() => {
  const prefix = `agreement_parties.${props.partyIndex}.`;

  return Object.keys(errors.value || {}).some((errorKey) => errorKey.startsWith(prefix));
});

// Ошибки в свёрнутой стороне — разворачиваем, чтобы их было видно
watch(hasPartyErrors, (value) => {
  if (value) collapsed.value = false;
});

/* ---------- Порядок сторон ---------- */

const moveParty = inject("moveParty", null);
const moveUpButton = ref(null);
const moveDownButton = ref(null);

// После перестановки фокус остаётся на той же кнопке (или на соседней, если эта стала недоступна),
// чтобы с клавиатуры можно было двигать сторону дальше
const move = async (direction) => {
  if (!moveParty?.(party.value, direction)) return;

  await nextTick();

  const same = direction < 0 ? moveUpButton.value : moveDownButton.value;
  const other = direction < 0 ? moveDownButton.value : moveUpButton.value;

  (same && !same.disabled ? same : other)?.focus();
};

/* ---------- Подсветка новой стороны и удаление ---------- */

// Значение берём один раз: подсветка нужна только в момент появления
const highlight = ref(props.highlightOnMount);
const removing = ref(false);

// Удаление: сначала анимация исчезновения, по её окончании — убираем сторону из списка.
// Ищем сторону по объекту, а не по номеру: номер мог измениться за время анимации.
let removeFallback = null;

const deleteParty = () => {
  // Минимум 2 участника
  if (removing.value || docData.value.agreement_parties.length <= 2) return;

  removing.value = true;

  // Если анимация не сработает (например, отключена в системе) — удаляем всё равно
  removeFallback = setTimeout(removeParty, 1200);
};

const removeParty = () => {
  clearTimeout(removeFallback);

  const parties = docData.value.agreement_parties;
  const index = parties.indexOf(party.value);

  if (index !== -1 && parties.length > 2) {
    parties.splice(index, 1);
  }
};

const onAnimationEnd = (event) => {
  // Только своя анимация, не всплывшая от вложенных элементов
  if (event.target !== event.currentTarget) return;

  if (removing.value) {
    removeParty();
  } else {
    highlight.value = false;
  }
};

/* ---------- Поиск по ИИН ---------- */

// Найденный по ИИН человек, чьи данные расходятся с введёнными: { name, apply }
const lookup = ref({ party: null, attorney: null });

// Поиск по ИИН идёт (индикатор в поле ИИН)
const lookupPending = ref({ party: false, attorney: false });

const runLookup = async (kind, iin) => {
  lookup.value[kind] = null;
  lookupPending.value[kind] = true;

  let result = null;

  try {
    result = await props.getUserById(props.partyIndex, iin, kind === "attorney");
  } finally {
    lookupPending.value[kind] = false;
  }

  // Пока шёл поиск, ИИН успели изменить — ответ уже не о нём
  const currentIin = kind === "attorney" ? party.value?.data?.attorney?.person?.iin : party.value?.iin;
  if (currentIin !== iin) return;

  if (result?.conflict) {
    lookup.value[kind] = { name: result.name, apply: result.apply };
  }
};

const applyLookup = (kind) => {
  lookup.value[kind]?.apply();
  lookup.value[kind] = null;
};

// Как только введены все 12 цифр. Подстановка данных не меняет ИИН — повторного поиска не будет.
// ИИН изменили — прежнее предложение подставить данные уже не о нём.
watch(
  () => party.value?.iin,
  (iin, prevIin) => {
    if (iin === prevIin) return;
    lookup.value.party = null;

    if (iin?.length === 12) {
      runLookup("party", iin);
    }
  },
);

watch(
  () => party.value?.data?.attorney?.person?.iin,
  (iin, prevIin) => {
    if (iin === prevIin) return;
    lookup.value.attorney = null;

    if (iin?.length === 12) {
      runLookup("attorney", iin);
    }
  },
);
</script>
