<template>
  <!-- Заглушка списка соглашений на время первой загрузки страницы -->
  <div class="custom-grid" aria-busy="true">
    <span class="sr-only" role="status">{{ $t("loading") }}</span>

    <!-- Кнопки «Создать» и «Фильтр» -->
    <div class="col-span-12 flex gap-3" aria-hidden="true">
      <span class="skeleton h-11 w-56 rounded-xl"></span>
      <span class="skeleton h-11 w-48 rounded-xl"></span>
    </div>

    <!-- Карточки «Требует действия» -->
    <div class="col-span-12" aria-hidden="true">
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 lg:gap-4">
        <div v-for="n in 3" :key="n" class="card p-3 lg:p-4 flex items-center gap-3 lg:gap-4">
          <span class="skeleton w-12 h-12 rounded-xl shrink-0"></span>
          <div class="flex-1 flex flex-col gap-2">
            <span class="skeleton h-6 w-10"></span>
            <span class="skeleton skeleton-text w-3/4"></span>
          </div>
        </div>
      </div>
    </div>

    <div class="col-span-12" aria-hidden="true">
      <!-- Телефон: карточки -->
      <div class="md:hidden flex flex-col gap-2">
        <agreementCardSkeleton v-for="n in props.rows" :key="n" />
      </div>

      <!-- Планшет и десктоп: таблица -->
      <div class="hidden md:block">
        <div class="table table-sm">
          <table>
            <thead>
              <tr>
                <th v-for="n in 5" :key="n">
                  <span class="skeleton skeleton-text w-24"></span>
                </th>
              </tr>
            </thead>
            <tbody>
              <agreementRowSkeleton v-for="n in props.rows" :key="n" />
            </tbody>
          </table>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import agreementRowSkeleton from "./agreementRowSkeleton.vue";
import agreementCardSkeleton from "./agreementCardSkeleton.vue";

const props = defineProps({
  rows: {
    type: Number,
    default: 5,
  },
});
</script>
