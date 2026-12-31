<template>
  <!-- Колокольчик в шапке кабинета: число непрочитанных и последние уведомления -->
  <dropdownMenu
    v-if="authUser"
    :dropdownArrow="false"
    menuClass="notif-menu"
    buttonClass="notif-btn"
  >
    <template v-slot:btn_content>
      <i class="ph ph-bell" aria-hidden="true"></i>
      <span v-if="unread > 0" class="notif-badge" aria-hidden="true">{{ unread > 99 ? "99+" : unread }}</span>
      <span class="sr-only">{{ unread > 0 ? $t("notifications.button_unread", { count: unread }) : $t("notifications.button") }}</span>
    </template>

    <template v-slot:menu_content>
      <li class="notif-head">
        <p class="notif-head-title">{{ $t("notifications.title") }}</p>
        <button v-if="unread > 0" type="button" class="notif-read-all" @click.stop="markAllRead()">
          {{ $t("notifications.read_all") }}
        </button>
      </li>

      <li v-if="!items.length" class="notif-empty">
        <i class="ph-duotone" :class="failed ? 'ph-warning-circle' : 'ph-bell-slash'" aria-hidden="true"></i>
        {{ failed ? $t("notifications.failed") : $t("notifications.empty") }}
      </li>

      <li v-else class="notif-list">
        <!-- Длинный список прокручивается, края плавно затухают -->
        <scrollFadeContainer :maxHeight="'min(70vh, 28rem)'" :fadeSize="32" class="notif-scroll">
          <button
            v-for="item in items"
            :key="item.id"
            type="button"
            class="notif-item"
            :class="{ unread: !item.read }"
            @click="openItem(item)"
          >
            <span class="notif-icon" :class="'notif-icon-' + item.type" aria-hidden="true">
              <i class="ph-duotone" :class="icons[item.type] || 'ph-bell'"></i>
            </span>
            <span class="notif-body">
              <span class="notif-title">{{ texts(item).title }}</span>
              <span class="notif-text">{{ texts(item).text }}</span>
              <span class="notif-time">{{ timeAgo(item.created_at) }}</span>
            </span>
            <span v-if="!item.read" class="notif-dot" aria-hidden="true"></span>
          </button>
        </scrollFadeContainer>
      </li>
    </template>
  </dropdownMenu>
</template>

<script setup>
import { ref, watch, onMounted, onBeforeUnmount } from "vue";
import dropdownMenu from "../ui/dropdownMenu.vue";
import scrollFadeContainer from "../ui/scrollFadeContainer.vue";
import { formatDateOnly } from "../../utils/formatDate";

// Сайт спрашивает сервер раз в 30 секунд, пока вкладка на виду.
// С Reverb новое приходит сигналом сразу, а опрос — раз в 5 минут, на всякий случай
const POLL_MS = 30000;
const LIVE_POLL_MS = 5 * 60000;
// Больше стольких новых сразу — одно общее сообщение вместо нескольких
const TOAST_LIMIT = 3;

const { t, locale } = useI18n();
const authUser = useSanctumUser();
const { refreshIdentity } = useSanctumAuth();
const toast = useToast();
const localePath = useLocalePath();
const { items, unread, failed, realtime, refresh, markRead, markAllRead, reset } = useNotifications();
const { $axiosPlugin } = useNuxtApp();
const { openModal: openSignatures, load: loadBilling } = useBilling();

const icons = {
  created: "ph-file-plus",
  updated: "ph-pencil-line",
  signed: "ph-note-pencil",
  completed: "ph-check-circle",
  completed_rate: "ph-star",
  your_turn: "ph-warning-circle",
  contract_notice: "ph-pencil-line",
  contract_reminder: "ph-clock",
  contract_overdue: "ph-prohibit",
  catalog_invite: "ph-users",
  mediator_left: "ph-user-minus",
  application_approved: "ph-check-circle",
  application_returned: "ph-arrow-counter-clockwise",
  application_rejected: "ph-prohibit",
  application_new: "ph-identification-card",
  order_new: "ph-shopping-cart",
  order_paid: "ph-wallet",
  order_cancelled: "ph-x-circle",
};

const capitalize = (value) =>
  (value || "")
    .split(" ")
    .map((part) => (part ? part.charAt(0).toUpperCase() + part.slice(1).toLowerCase() : ""))
    .join(" ");

// Уведомления о договоре присоединения — без документа: ведут в профиль
const isContract = (item) => item.type.startsWith("contract_");

const texts = (item) => {
  const key = `notifications.types.${item.type}`;
  const params = {
    doc: item.title || "",
    actor: capitalize(item.actor) || "—",
    document: t(`notifications.document.${item.document || "agreement"}`),
    due: formatDateOnly(item.due),
  };

  // Срока нет — договор уже подписан
  if (isContract(item) && !item.due) return { title: t(`${key}.title`), text: t("notifications.contract_signed") };

  return { title: t(`${key}.title`), text: t(`${key}.text`, params) };
};

// «5 мин назад» — свои тексты: в браузерах нет казахских данных для Intl.RelativeTimeFormat.
// Отсчёт от времени последнего опроса
const now = ref(Date.now());

const timeAgo = (iso) => {
  if (!iso) return "";

  const date = new Date(iso);
  const minutes = Math.floor((now.value - date.getTime()) / 60000);

  if (minutes < 1) return t("notifications.time.now");
  if (minutes < 60) return t("notifications.time.minutes", { count: minutes });
  if (minutes < 24 * 60) return t("notifications.time.hours", { count: Math.floor(minutes / 60) });
  if (minutes < 7 * 24 * 60) return t("notifications.time.days", { count: Math.floor(minutes / 1440) });

  return date.toLocaleDateString("ru-RU");
};

const openItem = (item) => {
  markRead(item);
  // Договор ещё не подписан — профиль сразу откроет его
  if (item.type === "mediator_left") return navigateTo(localePath("/dashboard/users"));
  if (item.type === "application_new") return navigateTo(localePath("/dashboard/applications"));
  if (item.type === "order_new") return navigateTo(localePath("/dashboard/orders"));
  if (item.type.startsWith("application_")) return navigateTo(localePath("/dashboard/profile"));
  // Пакет подписей — окно поверх любой страницы кабинета
  if (item.type.startsWith("order_")) {
    loadBilling();
    return openSignatures();
  }
  if (item.type === "catalog_invite") return navigateTo({ path: localePath("/dashboard/profile"), query: { catalog: "open" } });
  if (isContract(item)) return navigateTo({ path: localePath("/dashboard/profile"), query: item.due ? { contract: "open" } : {} });
  navigateTo({ path: localePath("/dashboard"), query: { open: item.uuid } });
};

let lastPoll = 0;

const poll = async () => {
  lastPoll = Date.now();
  now.value = Date.now();
  const fresh = await refresh();
  now.value = Date.now();

  // Начался или истёк срок подписания договора — плашка в кабинете
  if (fresh.some(isContract)) refreshIdentity();

  if (fresh.length > TOAST_LIMIT) {
    toast.info({ title: t("notifications.title"), message: t("notifications.new_many", { count: fresh.length }) });
    return;
  }

  // Старые сначала: самое новое окажется внизу, ближе к глазам
  [...fresh].reverse().forEach((item) => {
    const { title, text } = texts(item);
    toast.info({ title, message: text, timeout: 8000 });
  });
};

// Мгновенные сигналы (Reverb): сервер шлёт в личный канал «есть новое» без данных,
// список колокольчик забирает сам. Библиотеки грузятся, только если сервер их включил
let echo = null;
let echoTarget = "";
const live = ref(false);

const disconnectRealtime = () => {
  echo?.disconnect();
  echo = null;
  live.value = false;
};

const connectRealtime = async (config, userId) => {
  const target = config && userId ? `${config.key}@${config.host}:${config.port}/${userId}` : "";
  if (target === echoTarget) return;

  disconnectRealtime();
  echoTarget = target;
  if (!target) return;

  try {
    const [{ default: Echo }, { default: Pusher }] = await Promise.all([import("laravel-echo"), import("pusher-js")]);
    // Пока грузилось, вышел или вошёл другой
    if (echoTarget !== target) return;

    echo = new Echo({
      broadcaster: "reverb",
      Pusher,
      key: config.key,
      wsHost: config.host,
      wsPort: config.port,
      wssPort: config.port,
      forceTLS: config.tls,
      enabledTransports: ["ws", "wss"],
      authorizer: (channel) => ({
        authorize: (socketId, callback) => {
          $axiosPlugin
            .post("/notifications/socket_auth", { socket_id: socketId, channel_name: channel.name })
            .then((response) => callback(null, response.data))
            .catch((error) => callback(error, null));
        },
      }),
    });

    let connectedBefore = false;
    echo.connector.pusher.connection.bind("state_change", ({ current }) => {
      live.value = current === "connected";
      // Связь вернулась — забрать то, что пришло, пока её не было
      if (live.value && connectedBefore) poll();
      if (live.value) connectedBefore = true;
    });

    echo.private(`user.${userId}`).listen(".notifications", () => poll());
  } catch {
    // Не подключились — остаётся обычный опрос
    disconnectRealtime();
  }
};

watch([realtime, () => authUser.value?.user_id], ([config, userId]) => connectRealtime(config, userId));

let timer = null;

const onVisible = () => {
  if (document.visibilityState === "visible" && authUser.value) poll();
};

onMounted(() => {
  if (authUser.value) poll();

  timer = setInterval(() => {
    if (document.visibilityState !== "visible" || !authUser.value) return;
    if (live.value && Date.now() - lastPoll < LIVE_POLL_MS) return;
    poll();
  }, POLL_MS);
  document.addEventListener("visibilitychange", onVisible);
});

onBeforeUnmount(() => {
  clearInterval(timer);
  document.removeEventListener("visibilitychange", onVisible);
  echoTarget = "";
  disconnectRealtime();
});

// Вход, выход, другой пользователь, смена языка — список заново
watch(
  () => authUser.value?.user_id,
  (id) => {
    reset();
    if (id) poll();
  },
);

watch(locale, () => {
  if (authUser.value) refresh();
});
</script>
