<template>
  <div class="pagination-bar">
    <p class="pagination-info">
      {{
        $t("pagination.shown", {
          shown: props.items.data.length,
          total: props.items.total,
        })
      }}
    </p>

    <nav
      v-if="props.items && props.items.last_page > 1"
      class="pagination"
      :aria-label="$t('pagination.title')"
    >
      <button
        type="button"
        class="pagination-btn"
        :disabled="isFirstPage"
        :title="$t('pagination.first_page_title')"
        :aria-label="$t('pagination.first_page_title')"
        @click="setItems(props.items.first_page_url)"
      >
        <i class="pi pi-angle-double-left" aria-hidden="true"></i>
      </button>

      <button
        type="button"
        class="pagination-btn"
        :disabled="!prevUrl"
        :title="$t('pagination.previous_page_title')"
        :aria-label="$t('pagination.previous_page_title')"
        @click="setItems(prevUrl)"
      >
        <i class="pi pi-angle-left" aria-hidden="true"></i>
      </button>

      <template v-for="(link, index) in pageLinks" :key="index">
        <!-- Пропуск страниц «…» -->
        <span v-if="!link.url" class="pagination-dots" aria-hidden="true">…</span>

        <button
          v-else
          type="button"
          class="pagination-btn pagination-num"
          :class="{ active: link.active }"
          :aria-current="link.active ? 'page' : undefined"
          :tabindex="link.active ? -1 : undefined"
          @click="!link.active && setItems(link.url)"
        >
          {{ link.label }}
        </button>
      </template>

      <!-- Телефон: вместо списка номеров — «3 / 10» -->
      <span class="pagination-counter">
        {{ props.items.current_page }} / {{ props.items.last_page }}
      </span>

      <button
        type="button"
        class="pagination-btn"
        :disabled="!nextUrl"
        :title="$t('pagination.next_page_title')"
        :aria-label="$t('pagination.next_page_title')"
        @click="setItems(nextUrl)"
      >
        <i class="pi pi-angle-right" aria-hidden="true"></i>
      </button>

      <button
        type="button"
        class="pagination-btn"
        :disabled="isLastPage"
        :title="$t('pagination.last_page_title')"
        :aria-label="$t('pagination.last_page_title')"
        @click="setItems(props.items.last_page_url)"
      >
        <i class="pi pi-angle-double-right" aria-hidden="true"></i>
      </button>
    </nav>

    <label class="pagination-limit">
      <span>{{ $t("pagination.limit_per_page") }}</span>
      <span class="pagination-limit-select">
        <select v-model="perPage" @change="handlePerPageChange($event)">
          <option
            v-for="(value, index) in perPageValues"
            :key="index"
            :value="value"
          >
            {{
              index + 1 === perPageValues.length
                ? $t("pagination.unlimit")
                : value.toLocaleString("ru-RU")
            }}
          </option>
        </select>
        <i class="pi pi-chevron-down" aria-hidden="true"></i>
      </span>
    </label>
  </div>
</template>

<script setup>
import { ref, computed } from "vue";

const perPageValues = [5, 10, 100, 1000, 10000, 100000, 1000000];

const props = defineProps({
  items: {
    type: Object,
    required: true,
  },
  setItems: {
    type: Function,
    required: true,
  },
  onSelect: {
    type: Function,
    required: true,
  },
  // Оставлен для совместимости: подпись лимита больше не «плавающая», фон ей не нужен
  bgClassName: {
    type: String,
    required: false,
  },
  defaultPerPage: {
    type: Number,
    required: false,
  },
});

const perPage = ref(props.defaultPerPage || 10);

const handlePerPageChange = (event) => {
  const selectedValue = event.target.value;

  if (props.onSelect) {
    props.onSelect(selectedValue);
  }
  setTimeout(() => {
    props.setItems();
  }, 500);
};

// Laravel отдаёт links: [«назад», ...номера и «...», «вперёд»]
const links = computed(() => props.items.links || []);
const prevUrl = computed(() => links.value[0]?.url || null);
const nextUrl = computed(() => links.value[links.value.length - 1]?.url || null);

// Номера страниц и пропуски «...» (у пропуска нет url)
const pageLinks = computed(() => links.value.slice(1, -1));

const isFirstPage = computed(() => props.items.current_page <= 1);
const isLastPage = computed(
  () => props.items.current_page >= props.items.last_page,
);
</script>
