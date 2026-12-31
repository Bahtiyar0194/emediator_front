<template>
  <!-- min-h-screen: на низком экране страницу можно прокрутить, верх карточки не обрезается -->
  <main class="auth-page relative">
    <div class="auth-brand">
      <span class="auth-brand-name">
        <brandLogo size="lg" />
      </span>
      <p class="auth-brand-tagline">{{ $t("site.description") }}</p>
    </div>

    <div class="auth-card">
      <div class="card">
        <NuxtPage />
      </div>
    </div>
  </main>

  <modal
    :show="policyModalIsVisible"
    :onClose="() => (policyModalIsVisible = false)"
    :className="'modal-full'"
    :showLoader="false"
    :closeOnClickSelf="true"
  >
    <template v-slot:header_content>
      <h3>{{ $t("pages.privacy-policy.title") }}</h3>
    </template>
    <template v-slot:body_content>
      <content />
    </template>
  </modal>
</template>

<script setup>
import modal from '../components/ui/modal.vue';
import brandLogo from '../components/ui/brandLogo.vue';
import content from '../components/privacy-policy/content.vue';

const policyModalIsVisible = ref(false);

const openPolicyModal = () => {
  policyModalIsVisible.value = true;
};

provide("openPolicyModal", openPolicyModal);
</script>
