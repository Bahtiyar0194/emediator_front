<template>
  <dropdownMenu
    v-if="authUser"
    :dropdownArrow="true"
    menuClass="user-menu"
    buttonClass="user-chip"
  >
    <template v-slot:btn_content>
      <userAvatar :padding="0" :className="'w-9 h-9 text-sm'" :user="authUser" />
      <span class="user-chip-text">
        <span class="user-chip-name">{{ firstName }}</span>
        <span class="user-chip-role">{{ authUser.current_role_name }}</span>
      </span>
    </template>

    <template v-slot:menu_content>
      <!-- Кто вошёл -->
      <li class="user-menu-head">
        <userAvatar :padding="0" :className="'w-11 h-11 text-base'" :user="authUser" />
        <div class="min-w-0">
          <p class="user-menu-name">{{ fullName }}</p>
          <p class="user-menu-role">{{ authUser.current_role_name }}</p>
        </div>
      </li>

      <li class="user-menu-section">
        <nuxt-link :to="localePath('/dashboard/profile')" class="user-menu-item">
          <i class="ph ph-identification-card" aria-hidden="true"></i>
          {{ $t("pages.profile.title") }}
        </nuxt-link>
      </li>

      <!-- Смена роли — если ролей несколько -->
      <li v-if="authUser.roles.length > 1" class="user-menu-section">
        <p class="user-menu-label">{{ $t("pages.users.user_mode") }}</p>
        <button
          v-for="role in authUser.roles"
          :key="role.role_type_id"
          type="button"
          class="user-menu-item"
          :class="{ active: isCurrentRole(role) }"
          role="menuitemradio"
          :aria-checked="isCurrentRole(role) ? 'true' : 'false'"
          @click="!isCurrentRole(role) && changeUserMode(role.role_type_id)"
        >
          <i class="ph ph-user" aria-hidden="true"></i>
          <span class="flex-1 text-left">{{ role.user_role_type_name }}</span>
          <i
            v-if="isCurrentRole(role)"
            class="ph ph-check user-menu-check"
            aria-hidden="true"
          ></i>
        </button>
      </li>

      <!-- Пакет подписей — второй вход к окну пакета (первый — значок в шапке) -->
      <li v-if="billing?.payer" class="user-menu-section">
        <button type="button" class="user-menu-item" @click="openBillingModal()">
          <i class="ph ph-note-pencil" aria-hidden="true"></i>
          <span class="flex-1 text-left">{{ $t("billing.header.menu") }}</span>
          <span class="user-menu-count" :class="{ empty: billing.balance < 1 }">{{ billing.balance }}</span>
        </button>
      </li>

      <!-- Язык: на телефоне его нет в шапке -->
      <li class="user-menu-section user-menu-locale">
        <p class="user-menu-label">{{ $t("landing.nav.language") }}</p>
        <div class="px-2.5 pb-1"><selectLocale /></div>
      </li>

      <li class="user-menu-section">
        <nuxt-link :to="localePath('/logout')" class="user-menu-item danger">
          <i class="ph ph-sign-out" aria-hidden="true"></i>
          {{ $t("pages.logout.title") }}
        </nuxt-link>
      </li>
    </template>
  </dropdownMenu>
</template>
<script setup>
import { computed } from "vue";
import { useRouter } from "nuxt/app";
import dropdownMenu from "./ui/dropdownMenu.vue";
import userAvatar from "./ui/userAvatar.vue";
import selectLocale from "./ui/selectLocale.vue";

const authUser = useSanctumUser();
const { $axiosPlugin } = useNuxtApp();
const { refreshIdentity } = useSanctumAuth();
const router = useRouter();
const { billing, openModal: openBillingModal } = useBilling();

const capitalize = (value) =>
  value ? value.charAt(0).toUpperCase() + value.slice(1).toLowerCase() : "";

const firstName = computed(() => capitalize(authUser.value?.first_name));

const fullName = computed(() =>
  [authUser.value?.last_name, authUser.value?.first_name, authUser.value?.given_name]
    .filter(Boolean)
    .map(capitalize)
    .join(" "),
);

const isCurrentRole = (role) =>
  authUser.value?.current_role_id == role.role_type_id;

const changeUserMode = async (role_type_id) => {
  await $axiosPlugin
    .post("auth/change_mode/" + role_type_id)
    .then(() => {
      refreshIdentity();
    })
    .catch((err) => {
      if (err.response) {
        router.push({
          path: "/error",
          query: {
            status: err.response.status,
            message: err.response.data.message,
            url: err.request.responseURL,
          },
        });
      } else {
        router.push("/error");
      }
    });
};
</script>
