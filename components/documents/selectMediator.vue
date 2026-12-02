<template>
  <div class="custom-grid">
    <div class="col-span-12">
      <div class="form-group-border select active label-active">
        <i class="pi pi-id-card"></i>
        <select v-model.number="docData.mediator_id" :disabled="contractLocked">
          <option disabled :value="null">
            {{ $t("pages.documents.mediator.select.required") }}
          </option>
          <option
            v-for="option in mediators"
            :key="option.user_id"
            :value="option.user_id"
          >
            {{ option.last_name }} {{ option.first_name }}
            {{ option.given_name }} ({{ option.association_name_full }})
          </option>
        </select>
        <label
          :class="{
            'label-error': errors['mediator_id'],
          }"
        >
          {{
            errors["mediator_id"]
              ? $t("pages.documents.mediator.select.required")
              : $t("pages.documents.mediator.title")
          }}
        </label>
      </div>
    </div>

    <div v-if="contractLocked" class="col-span-12">
      <p class="text-sm text-inactive mb-0">
        <i class="pi pi-lock mr-1"></i>
        {{ $t("pages.documents.contract.locked.mediator") }}
      </p>
    </div>
  </div>
</template>
<script setup>
const props = defineProps({
  errors: {
    type: Object,
    required: true,
  },
  mediators: {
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

// Суммы договора (предоплата, вознаграждение) перенесены на шаг «Формирование договора»
const { errors, mediators, docData, mode } = toRefs(props);

// Договор уже подписан — медиатор в нём зафиксирован
const contractLocked = inject("contractLocked", ref(false));
</script>
