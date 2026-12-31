<template>
  <div>
    <header class="db__header">
      <nuxt-link :to="localePath('/dashboard')" class="db__brand">
        <brandLogo />
      </nuxt-link>

      <div class="db__header-actions">
        <!-- Остаток подписей — только у медиатора, который платит подписями -->
        <signaturesHeaderChip />
        <!-- На телефоне язык — в меню пользователя, чтобы поместился полный логотип -->
        <selectLocale class="db__header-locale" />
        <span class="db__header-divider" aria-hidden="true"></span>
        <!-- Уведомления — рядом с аватаром -->
        <notificationBell />
        <authUserMenu />
      </div>
    </header>
    <div class="flex">
      <div
        class="db__sidebar__menu"
        @mouseenter="showMenu = true"
        @mouseleave="showMenu = false"
        @click="showMenu = true"
      >
        <roleProvider
          v-for="(item, index) in dashboardMenu"
          :key="index"
          :roles="item.roles"
        >
          <nuxt-link :to="localePath(item.link)">
            <i :class="item.icon"></i>
            <!-- Ждут вашей подписи, неоплаченные заказы, заявки на проверке: видно и в свёрнутом меню -->
            <span
              v-if="item.badge && badges[item.badge] > 0"
              class="db__menu-badge"
              :aria-label="$t(`pages.${item.badge}.menu_badge`, { count: badges[item.badge] })"
            >
              {{ badges[item.badge] > 99 ? "99+" : badges[item.badge] }}
            </span>
            <!-- В профиле нужно действие: договор, возвращённая заявка, каталог -->
            <span
              v-else-if="item.dot && dots[item.dot]"
              class="db__menu-dot"
              role="img"
              :aria-label="$t(`pages.${item.dot}.menu_dot`)"
            ></span>
            <span class="font-medium" :class="{ show: showMenu === true }">{{
              $t(item.title)
            }}</span>
          </nuxt-link>
        </roleProvider>
      </div>
      <div class="db__content">
        <div v-if="hasAccess" class="custom-grid">
          <div class="col-span-12">
            <breadcrumb />
          </div>
          <!-- В профиле есть сам договор — там плашка не нужна -->
          <div v-if="authUser?.joining_contract && !onProfilePage" class="col-span-12">
            <contractBanner />
          </div>
          <NuxtPage />
        </div>
        <div v-else class="custom-grid">
          <div class="col-span-12">
            <div class="content-center">
              <i class="ph-duotone ph-lock-simple text-6xl mb-2 text-corp"></i>
              <div class="text-center">
                <h4 class="mb-2">{{ $t("errors.page_is_not_available") }}</h4>
                <nuxt-link class="text-corp" :to="localePath('/dashboard')"
                  >{{ $t("pages.dashboard.go_to_dashboard") }}
                </nuxt-link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <toastContainer />

    <!-- Пакет подписей: одно окно на весь кабинет (открывают значок в шапке, меню профиля, плашки) -->
    <signaturesModal
      :show="billingModalVisible"
      :billing="billing"
      :onClose="closeBillingModal"
      @changed="loadBilling"
    />

    <!-- Политика конфиденциальности: открывается из согласия при подписании (signButtons) -->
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
        <policyContent />
      </template>
    </modal>
  </div>
</template>

<script setup>
import selectLocale from "../components/ui/selectLocale.vue";
import brandLogo from "../components/ui/brandLogo.vue";
import authUserMenu from "../components/authUserMenu.vue";
import notificationBell from "../components/notifications/notificationBell.vue";
import { useRoute } from "nuxt/app";
import roleProvider from "../components/ui/roleProvider.vue";
import contractBanner from "../components/cabinet/contractBanner.vue";
import breadcrumb from "../components/ui/breadcrumb.vue";
import toastContainer from "../components/ui/toastContainer.vue";
import modal from "../components/ui/modal.vue";
import policyContent from "../components/privacy-policy/content.vue";
import signaturesHeaderChip from "../components/billing/signaturesHeaderChip.vue";
import signaturesModal from "../components/billing/signaturesModal.vue";

const authUser = useSanctumUser();
const localePath = useLocalePath();
const menuWrapper = ref(null);
const showMenu = ref(false);

const policyModalIsVisible = ref(false);

provide("openPolicyModal", () => {
  policyModalIsVisible.value = true;
});

// Роли: 1 — супер-администратор, 2 — администратор, 3 — медиатор, 4 — пользователь, 5 — владелец
const dashboardMenu = [
  {
    title: "pages.dashboard.title",
    icon: "ph-duotone ph-house",
    link: "/dashboard",
    roles: [1, 2, 3, 4, 5],
    badge: "dashboard",
  },
  {
    title: "pages.users.title",
    icon: "ph-duotone ph-users",
    link: "/dashboard/users",
    roles: [1, 2, 5],
  },
  {
    title: "pages.reports.title",
    icon: "ph-duotone ph-chart-bar",
    link: "/dashboard/reports",
    roles: [1, 5],
  },
  {
    title: "pages.orders.title",
    icon: "ph-duotone ph-wallet",
    link: "/dashboard/orders",
    roles: [1, 5],
    badge: "orders",
  },
  {
    title: "pages.applications.title",
    icon: "ph-duotone ph-seal-check",
    link: "/dashboard/applications",
    roles: [1, 5],
    badge: "applications",
  },
  {
    title: "pages.operator.title",
    icon: "ph-duotone ph-buildings",
    link: "/dashboard/operator",
    roles: [5],
  },
  {
    title: "pages.profile.title",
    icon: "ph-duotone ph-identification-card",
    link: "/dashboard/profile",
    roles: [1, 2, 3, 4, 5],
    dot: "profile",
  },
];

const route = useRoute();

const {
  billing,
  modalVisible: billingModalVisible,
  load: loadBilling,
  openModal: openBillingModal,
  closeModal: closeBillingModal,
} = useBilling();

// Ссылка из Telegram «оплата подтверждена» (?signatures=open): открываем пакет подписей
const router = useRouter();
const openRequestedSignatures = () => {
  if (route.query.signatures !== "open") return;
  loadBilling();
  openBillingModal();
  const { signatures, ...query } = route.query;
  router.replace({ query });
};
watch(() => route.query.signatures, openRequestedSignatures);

// Значки у «Заказов подписей» и «Заявок медиаторов» — только владельцу и главному администратору; обновляем при каждом переходе
const { count: pendingOrders, refresh: refreshPendingOrders } = usePendingOrders();
const { count: pendingApplications, refresh: refreshPendingApplications } = usePendingApplications();
// Документы, ждущие подписи, и точка у профиля — из опроса колокольчика (раз в 30 секунд)
const { menu: notificationMenu } = useNotifications();
const badges = computed(() => ({
  dashboard: notificationMenu.value.sign,
  orders: pendingOrders.value,
  applications: pendingApplications.value,
}));
const dots = computed(() => ({ profile: notificationMenu.value.profile }));
const isSuperAdmin = computed(() => [1, 5].includes(authUser.value?.current_role_id));

watch(
  () => [route.path, isSuperAdmin.value],
  () => {
    if (!isSuperAdmin.value) return;
    refreshPendingOrders();
    refreshPendingApplications();
  },
  { immediate: true },
);

const onProfilePage = computed(() => route.path.replace(/\/+$/, "") === localePath("/dashboard/profile"));

const hasAccess = computed(() => {
  // Без параметров и косой черты в конце: «/dashboard/orders?x=1» — та же закрытая страница
  const path = route.path.replace(/\/+$/, "");
  const currentMenuItem = dashboardMenu.find(
    (item) => localePath(item.link) === path,
  );
  if (currentMenuItem) {
    if (currentMenuItem.roles.includes(authUser.value?.current_role_id)) {
      return true;
    } else {
      return false;
    }
  }
  return true;
});

const handleClickOutside = (event) => {
  // если есть элемент меню и клик был вне его — скрываем меню
  if (menuWrapper.value && !menuWrapper.value.contains(event.target)) {
    showMenu.value = false;
  }
};

onMounted(() => {
  document.addEventListener("click", handleClickOutside);
  openRequestedSignatures();
});

onBeforeUnmount(() => {
  document.removeEventListener("click", handleClickOutside);
});
</script>
