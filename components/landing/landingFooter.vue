<template>
  <footer class="landing-footer">
    <div class="landing-container landing-footer-inner">
      <div>
        <p class="landing-footer-brand">
          <span class="db__brand-mark" aria-hidden="true">E</span>
          E-Mediator
        </p>
        <p>{{ $t("site.description") }}</p>
      </div>
      <div>
        <p>{{ $contacts.legal_name[lang] }}</p>
        <p>{{ $t("landing.footer.bin") }}: {{ $contacts.bin }}</p>
        <p>{{ $contacts.legal_address[lang] }}</p>
      </div>
      <div class="landing-footer-links">
        <button type="button" class="landing-footer-link" @click="policyVisible = true">
          {{ $t("pages.privacy-policy.title") }}
        </button>
        <p>© {{ year }} {{ $contacts.site_name }}</p>
      </div>
    </div>
  </footer>

  <modal
    :show="policyVisible"
    :onClose="() => (policyVisible = false)"
    :className="'modal-full'"
    :showLoader="false"
    :closeOnClickSelf="true"
  >
    <template v-slot:header_content>
      <h3>{{ $t("pages.privacy-policy.title") }}</h3>
    </template>
    <template v-slot:body_content>
      <policyContent />
    </template>
  </modal>
</template>

<script setup>
import { computed, ref } from "vue";
import modal from "../ui/modal.vue";
import policyContent from "../privacy-policy/content.vue";

const { locale } = useI18n();
const lang = computed(() => (locale.value === "kk" ? "kk" : "ru"));
const year = new Date().getFullYear();
const policyVisible = ref(false);
</script>
