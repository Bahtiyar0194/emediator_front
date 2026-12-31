<template>
  <previewAgreement />

  <stepName
    :num="2"
    :title="$t('pages.documents.attributes.alimony_data.children.title')"
  />

  <template v-if="docData.agreement_data.children">
    <div
      v-for="(child, index) in docData.agreement_data.children"
      :key="index"
      class="col-span-12"
    >
      <div class="custom-grid">
        <div
          v-if="docData.agreement_data.children.length > 1"
          class="col-span-12"
        >
          <div class="flex flex-wrap gap-2 items-center">
            <p class="mb-0 font-medium">
              {{ $t("pages.documents.attributes.alimony_data.children.child") }}
              #{{ index + 1 }}
            </p>

            <button
              v-if="index > 0"
              type="button"
              @click="removeChild(index)"
              class="btn btn-sm btn-outline-danger"
            >
              <i class="ph ph-trash"></i>
              {{ $t("delete") }}
            </button>
          </div>
        </div>

        <div class="col-span-12 lg:col-span-3">
          <div class="form-group-border active">
            <i class="ph ph-user"></i>
            <input type="text" v-model="child.last_name" placeholder=" " />
            <label
              :class="{
                'label-error':
                  errors[`agreement_data.children.${index}.${'last_name'}`],
              }"
            >
              {{
                errors[`agreement_data.children.${index}.${"last_name"}`]?.[0]
                  ? $t("form.last_name.required")
                  : $t("form.last_name.title")
              }}
            </label>
          </div>
        </div>
        <div class="col-span-12 lg:col-span-3">
          <div class="form-group-border active">
            <i class="ph ph-user"></i>
            <input type="text" v-model="child.first_name" placeholder=" " />
            <label
              :class="{
                'label-error':
                  errors[`agreement_data.children.${index}.${'first_name'}`],
              }"
            >
              {{
                errors[`agreement_data.children.${index}.${"first_name"}`]?.[0]
                  ? $t("form.name.required")
                  : $t("form.name.title")
              }}
            </label>
          </div>
        </div>

        <div class="col-span-12 lg:col-span-3">
          <div class="form-group-border active">
            <i class="ph ph-user"></i>
            <input type="text" v-model="child.given_name" placeholder=" " />
            <label
              :class="{
                'label-error':
                  errors[`agreement_data.children.${index}.${'given_name'}`],
              }"
            >
              {{
                errors[`agreement_data.children.${index}.${"given_name"}`]?.[0]
                  ? $t("form.given_name.required")
                  : $t("form.given_name.title")
              }}
            </label>
          </div>
        </div>

        <div class="col-span-12 lg:col-span-3">
          <div class="form-group-border active w-full">
            <i class="ph ph-calendar-blank"></i>
            <input type="date" v-model="child.birth_date" placeholder=" " />
            <label
              :class="{
                'label-error':
                  errors[`agreement_data.children.${index}.${'birth_date'}`],
              }"
            >
              {{
                errors[`agreement_data.children.${index}.${"birth_date"}`]?.[0]
                  ? $t("form.birth_date.required")
                  : $t("form.birth_date.title")
              }}
            </label>
          </div>
        </div>

        <div class="col-span-12">
          <div class="form-group-border select active label-active">
            <i class="ph ph-map-pin"></i>
            <select v-model="child.residential_address">
              <option disabled selected value="">
                {{ $t("form.residential_address.select") }}
              </option>
              <option :value="1">
                {{ docData.last_name_1 }} {{ docData.first_name_1 }} ({{
                  $t("pages.documents.party_1")
                }})
              </option>
              <option :value="2">
                {{ docData.last_name_2 }} {{ docData.first_name_2 }} ({{
                  $t("pages.documents.party_2")
                }})
              </option>
            </select>
            <label
              :class="{
                'label-error':
                  errors[
                    `agreement_data.children.${index}.${'residential_address'}`
                  ],
              }"
            >
              {{
                errors[
                  `agreement_data.children.${index}.${"residential_address"}`
                ]?.[0]
                  ? $t("form.residential_address.required")
                  : $t("form.residential_address.title")
              }}
            </label>
          </div>
        </div>
      </div>
    </div>

    <div class="col-span-12">
      <button type="button" @click="addChild" class="btn btn-sm btn-success">
        <i class="ph ph-user-plus"></i>
        {{ $t("pages.documents.attributes.alimony_data.children.add") }}
      </button>
    </div>
  </template>
</template>

<script setup>
import stepName from "../../ui/stepName.vue";
import previewAgreement from "../previewAgreement.vue";
import { onBeforeUnmount, onMounted } from "vue";

const props = defineProps({
  errors: {
    type: Object,
    required: true,
  },
  // Мастер передаёт ref с режимом ("create" | "edit"): toRefs вернёт его же, mode.value — строка
  mode: {
    type: [String, Object],
    required: true,
  },
  docData: {
    type: Object,
    required: true,
  },
});

const { errors, docData } = toRefs(props);

const createChild = () => ({
  last_name: null,
  first_name: null,
  given_name: null,
  birth_date: null,
  residential_address: null,
});

const addChild = () => {
  docData.value.agreement_data.children.push(createChild());
};

const removeChild = (index) => {
  docData.value.agreement_data.children.splice(index, 1);
};

onMounted(() => {
  if (!docData.value.agreement_data.children) {
    docData.value.agreement_data.children = [];
    docData.value.agreement_data.children.push(createChild());
  }
});

onBeforeUnmount(() => {
  docData.value.agreement_data = {};
});
</script>
