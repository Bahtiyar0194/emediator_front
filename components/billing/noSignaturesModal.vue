<template>
  <!-- Подписи в пакете закончились: что это значит и как пополнить -->
  <modal
    :show="show"
    :onClose="onClose"
    :className="'modal-md'"
    :showLoader="false"
    :showPendingText="false"
    :closeOnClickSelf="true"
  >
    <template v-slot:header_content>
      <h4>{{ $t("billing.empty.title") }}</h4>
    </template>
    <template v-slot:body_content>
      <p>{{ $t("billing.empty.text") }}</p>
      <p class="text-inactive">{{ $t("billing.one_signature") }}</p>

      <p class="mb-1"><b>{{ $t("billing.empty.how") }}</b></p>
      <ul class="no-signatures-contacts">
        <li>
          <i class="pi pi-phone" aria-hidden="true"></i>
          <a :href="`tel:${$contacts.phone}`">{{ $contacts.phone_format }}</a>
        </li>
        <li>
          <i class="pi pi-envelope" aria-hidden="true"></i>
          <a :href="`mailto:${$contacts.email}`">{{ $contacts.email }}</a>
        </li>
      </ul>

      <div class="btn-wrap justify-end mt-4">
        <button type="button" class="btn btn-light" @click="onClose">
          {{ $t("close") }}
        </button>
        <a
          class="btn btn-success"
          :href="`https://wa.me/${String($contacts.phone).replace(/\D/g, '')}?text=${encodeURIComponent($t('billing.empty.whatsapp_text'))}`"
          target="_blank"
          rel="noopener"
        >
          <i class="pi pi-whatsapp"></i>
          {{ $t("billing.empty.whatsapp") }}
        </a>
      </div>
    </template>
  </modal>
</template>

<script setup>
import modal from "../ui/modal.vue";

defineProps({
  show: {
    type: Boolean,
    default: false,
  },
  onClose: {
    type: Function,
    required: true,
  },
});
</script>
