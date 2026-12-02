<template>
  <div class="custom-grid">
    <div class="col-span-12">
      <h2>{{ $t("pages.documents.contract.alt_title") }}</h2>
    </div>

    <!-- Договор уже подписан: он сохраняется без изменений, редактировать нечего -->
    <template v-if="contractLocked">
      <div class="col-span-12">
        <alert :className="'light'">
          <div class="flex flex-col items-center gap-2 py-2">
            <i class="pi pi-lock text-3xl text-corp"></i>
            <p class="font-semibold mb-0">
              {{ $t("pages.documents.contract.locked.title") }}
            </p>
            <p class="text-sm mb-0">
              {{ $t("pages.documents.contract.locked.description") }}
            </p>
          </div>
        </alert>
      </div>

      <div class="col-span-12 lg:col-span-6">
        <div class="form-group-border active">
          <i class="pi pi-money-bill"></i>
          <input :value="prePayment" disabled placeholder=" " />
          <label>{{ $t("pages.documents.contract.prepayment") }}</label>
        </div>
      </div>

      <div class="col-span-12 lg:col-span-6">
        <div class="form-group-border active">
          <i class="pi pi-money-bill"></i>
          <input :value="award" disabled placeholder=" " />
          <label>{{ $t("pages.documents.contract.award") }}</label>
        </div>
      </div>
    </template>

    <template v-else>
    <!-- 1. Суммы -->
    <stepName :num="1" :title="$t('pages.documents.contract.cost')" />

    <div class="col-span-12 lg:col-span-6">
      <div class="form-group-border active">
        <i class="pi pi-money-bill"></i>
        <input v-model="prePayment" v-digits-only placeholder=" " />
        <label :class="{ 'label-error': getError('prepayment') }">
          {{
            getError("prepayment") || $t("pages.documents.contract.prepayment")
          }}
        </label>
      </div>
    </div>

    <div class="col-span-12 lg:col-span-6">
      <div class="form-group-border active">
        <i class="pi pi-money-bill"></i>
        <input v-model="award" v-digits-only placeholder=" " />
        <label :class="{ 'label-error': getError('award') }">
          {{ getError("award") || $t("pages.documents.contract.award") }}
        </label>
      </div>
    </div>

    <!-- 2. Текст договора -->
    <stepName :num="2" :title="$t('pages.documents.contract.text')" />

    <div class="col-span-12 lg:col-span-4">
      <div class="form-group-border select active label-active">
        <i class="pi pi-language"></i>
        <select
          :value="docData.contract_lang"
          @change="onSelectLang($event.target.value)"
        >
          <option v-for="lang in documentLangs" :key="lang.code" :value="lang.code">
            {{ lang.name }}
          </option>
        </select>
        <label>{{ $t("pages.documents.contract.language") }}</label>
      </div>
    </div>

    <div class="col-span-12 lg:col-span-8">
      <div class="form-group-border select active label-active">
        <i class="pi pi-file"></i>
        <select
          :value="docData.contract_template.id ?? ''"
          @change="onSelectTemplate($event.target.value)"
        >
          <option value="">
            {{ $t("pages.documents.contract.typical") }}
          </option>
          <option
            v-for="option in myContractTemplates"
            :key="option.template_id"
            :value="option.template_id"
          >
            {{ templateLabel(option) }}
          </option>
        </select>
        <label>{{
          $t("pages.documents.contract.custom_template.select")
        }}</label>
      </div>
    </div>

    <div class="col-span-12">
      <alert :className="'light'">
        <p class="mb-0 text-sm text-left">
          <i class="pi pi-info-circle mr-1"></i>
          {{
            $t("pages.documents.contract.placeholders_hint", {
              prepayment: "{prepayment}",
              award: "{award}",
            })
          }}
        </p>
      </alert>
    </div>

    <!-- Шапка договора: стороны и медиатор, как в PDF -->
    <div
      v-if="contractPreviewDocument"
      class="col-span-12"
      v-html="sanitize(contractPreviewDocument)"
    ></div>

    <div v-if="errors['contract_points']" class="col-span-12">
      <p class="text-danger mb-0">
        {{ $t("pages.documents.contract.points_required") }}
      </p>
    </div>

    <div class="col-span-12">
      <template v-if="contractPoints.length">
        <textEditorToolbar />
        <TransitionGroup
          tag="ul"
          class="list-group nowrap"
          :move="{ transition: { duration: 0.3 } }"
        >
          <pointItem
            v-for="(point, i) in contractPoints"
            :key="point.point_id"
            :node="point"
            :index="i"
            :parentList="contractPoints"
            :path="[i]"
          />
        </TransitionGroup>
      </template>

      <button v-else type="button" class="btn btn-light" @click="addFirstPoint">
        <i class="pi pi-plus"></i>
        {{ $t("pages.documents.point.add") }}
      </button>
    </div>

    <!-- 3. Сохранение как шаблон -->
    <div class="col-span-12">
      <label class="custom-checkbox">
        <input type="checkbox" v-model="docData.contract_template.save" />
        <span>{{
          docData.contract_template.id
            ? $t("pages.documents.contract.custom_template.save_changes")
            : $t("pages.documents.contract.custom_template.save")
        }}</span>
      </label>
    </div>

    <div v-if="docData.contract_template.save === true" class="col-span-12">
      <div class="form-group-border active">
        <i class="pi pi-file"></i>
        <input
          v-model="docData.contract_template.name"
          type="text"
          placeholder=" "
        />
        <label :class="{ 'label-error': errors['contract_template.name'] }">
          {{
            errors["contract_template.name"]?.[0] ||
            $t("pages.documents.contract.custom_template.name")
          }}
        </label>
      </div>
    </div>
    </template>
  </div>
</template>

<script setup>
import { inject, onMounted, provide } from "vue";
import pointItem from "./pointItem.vue";
import stepName from "../ui/stepName.vue";
import alert from "../ui/alert.vue";
import textEditorToolbar from "../ui/textEditorToolbar.vue";
import { documentLangs, templateLabel } from "../../utils/documentLangs";
import { sanitize } from "../../utils/sanitize";

const props = defineProps({
  errors: {
    type: Object,
    required: true,
  },
  docData: {
    type: Object,
    required: true,
  },
  mode: {
    type: Object,
    required: true,
  },
});

const { errors, docData } = toRefs(props);

const { getError } = useAgreementFormErrors(errors, "contract_data");

const prePayment = useNumberMask(docData.value.contract_data, "prepayment");
const award = useNumberMask(docData.value.contract_data, "award");

const contractLocked = inject("contractLocked", ref(false));
const contractPoints = inject("contractPoints");
const contractPreviewDocument = inject("contractPreviewDocument", ref(""));
const myContractTemplates = inject("myContractTemplates");
const getMyContractTemplates = inject("getMyContractTemplates");
const selectContractTemplate = inject("selectContractTemplate");

// pointItem регистрирует в itemRefs свои элементы для прокрутки к новым пунктам
const itemRefs = ref({});
provide("itemRefs", itemRefs);

const onSelectTemplate = (value) => {
  const templateId = value ? Number(value) : null;
  docData.value.contract_template.id = templateId;

  // Подставляем название, чтобы «Сохранить изменения в шаблоне» не требовало вводить его заново
  const template = myContractTemplates.value.find(
    (t) => t.template_id === templateId,
  );
  docData.value.contract_template.name = template?.template_name || null;

  // Договор составляется на языке выбранного шаблона
  if (template?.lang) {
    docData.value.contract_lang = template.lang;
  }

  selectContractTemplate(templateId);
};

// Смена языка договора: шапка, подписи и суммы прописью в PDF будут на нём.
// Если выбран шаблон на другом языке — берём шаблон с тем же названием на новом
// языке, а если такого нет — сбрасываем шаблон и подставляем типовой текст.
const onSelectLang = (lang) => {
  docData.value.contract_lang = lang;

  const templateId = docData.value.contract_template.id;
  const current = myContractTemplates.value.find(
    (t) => t.template_id === templateId,
  );

  // Шаблон уже на этом языке (или шаблоны ещё не загружены) — текст не трогаем
  if (templateId && (!current || current.lang === lang)) return;

  const twin =
    current &&
    myContractTemplates.value.find(
      (t) => t.lang === lang && t.template_name === current.template_name,
    );

  if (templateId && !twin) {
    // Иначе «Сохранить изменения в шаблоне» превратилось бы в создание нового без названия
    docData.value.contract_template.save = false;
  }

  onSelectTemplate(twin ? twin.template_id : null);
};

const addFirstPoint = () => {
  contractPoints.value.push({
    point_id: Date.now(),
    content: "",
    children: [],
  });
};

onMounted(async () => {
  // Подписанный договор не редактируется — шаблоны не нужны
  if (contractLocked.value) return;

  await getMyContractTemplates();

  // При редактировании договора, основанного на шаблоне, подставляем его название
  const template = docData.value.contract_template;
  if (template.id && !template.name) {
    template.name =
      myContractTemplates.value.find((t) => t.template_id === template.id)
        ?.template_name || null;
  }
});
</script>
