<template>
  <client-only>
    <div class="toast-container" aria-live="polite">
      <TransitionGroup name="toast">
        <div
          v-for="toast in toasts"
          :key="toast.id"
          class="toast"
          :class="'toast-' + toast.type"
          :role="toast.type === 'error' ? 'alert' : 'status'"
        >
          <i class="pi toast-icon" :class="icons[toast.type]"></i>

          <div class="min-w-0 flex-1">
            <p v-if="toast.title" class="font-semibold mb-0">
              {{ toast.title }}
            </p>
            <p v-if="toast.message" class="text-sm text-inactive mb-0 break-words">
              {{ toast.message }}
            </p>
          </div>

          <button
            type="button"
            class="toast-close"
            :aria-label="$t('close')"
            @click="remove(toast.id)"
          >
            <i class="pi pi-times"></i>
          </button>
        </div>
      </TransitionGroup>
    </div>
  </client-only>
</template>

<script setup>
const { toasts, remove } = useToast();

const icons = {
  error: "pi-times-circle text-danger",
  success: "pi-check-circle text-success",
  info: "pi-info-circle text-corp",
  warning: "pi-exclamation-triangle text-amber-500",
};
</script>
