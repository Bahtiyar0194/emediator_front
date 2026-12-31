<template>
  <!-- Действующий медиатор ещё не подписал договор присоединения: до какого числа и что будет после.
       Не скрывается: исчезает после подписания -->
  <div v-if="notice" class="signatures-banner" :class="notice.overdue ? 'empty' : 'low'" role="status">
    <i
      class="ph signatures-banner-icon"
      :class="notice.overdue ? 'ph-prohibit' : 'ph-pencil-line'"
      aria-hidden="true"
    ></i>

    <div class="min-w-0 flex-1">
      <p class="signatures-banner-title">
        {{ $t(`pages.profile.contract.${notice.overdue ? "overdue_title" : "due_title"}`, { date: formatDateOnly(notice.due) }) }}
      </p>
      <p class="signatures-banner-text">
        {{ $t(`pages.profile.contract.${notice.overdue ? "overdue_text" : "due_text"}`) }}
      </p>
    </div>

    <div class="signatures-banner-actions">
      <nuxt-link :to="{ path: localePath('/dashboard/profile'), query: { contract: 'open' } }" class="btn btn-sm btn-primary">
        {{ $t("pages.profile.contract.open") }}
      </nuxt-link>
    </div>
  </div>
</template>

<script setup>
import { computed } from "vue";
import { formatDateOnly } from "../../utils/formatDate";

const authUser = useSanctumUser();
const localePath = useLocalePath();

// Ответ /auth/me: { due, overdue } или null
const notice = computed(() => authUser.value?.joining_contract || null);
</script>
