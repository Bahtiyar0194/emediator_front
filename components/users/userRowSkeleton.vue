<template>
  <!-- Строка-заглушка таблицы пользователей (колонки как в pages/dashboard/users/index.vue) -->
  <tr class="skeleton-row" aria-hidden="true">
    <td>
      <div class="flex items-center gap-2">
        <span class="skeleton skeleton-circle w-6 h-6"></span>
        <span class="skeleton skeleton-text w-32"></span>
      </div>
    </td>
    <td><span class="skeleton skeleton-text w-24"></span></td>
    <td><span class="skeleton skeleton-text w-36"></span></td>
    <td><span class="skeleton skeleton-text w-28"></span></td>
    <td><span class="skeleton skeleton-text w-32"></span></td>
    <td><span class="skeleton skeleton-text w-16"></span></td>
  </tr>
</template>
