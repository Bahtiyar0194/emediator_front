<template>
  <div v-if="props.showTabHeader === true" ref="headerBlockRef" class="col-span-12">
    <div class="tab-header" :class="`tab-header-${props.align}`">
      <div
        ref="headerRef"
        class="tab-header-wrap"
        role="tablist"
        aria-orientation="horizontal"
      >
        <button
          v-for="tab in props.tabs"
          :key="tab.name"
          :ref="(el) => setTabButtonRef(tab.name, el)"
          type="button"
          class="tab-header-item"
          role="tab"
          :id="getTabId(tab.name)"
          :aria-selected="activeTab === tab.name ? 'true' : 'false'"
          :aria-controls="getPanelId(tab.name)"
          :tabindex="activeTab === tab.name ? 0 : -1"
          :class="[{ active: activeTab === tab.name }, tab.className || '']"
          @click="selectTab(tab.name)"
          @keydown="handleTabKeydown($event, tab.name)"
        >
          <i v-if="tab.icon" :class="tab.icon" aria-hidden="true"></i>
          <span class="tab-header-title">{{ tab.title }}</span>
          <span
            v-if="tab.badge !== undefined && tab.badge !== null && tab.badge !== ''"
            class="tab-badge"
            :class="tab.badgeClass || ''"
            :title="tab.badgeLabel || null"
          >
            {{ tab.badge }}
            <span v-if="tab.badgeLabel" class="sr-only">{{ tab.badgeLabel }}</span>
          </span>
        </button>

        <!-- Подложка активной вкладки: двигается под выбранную кнопку -->
        <div
          class="tab-bg-slider"
          :class="{ 'tab-bg-slider-ready': sliderReady, 'no-transition': !sliderAnimated }"
          :style="sliderStyle"
          aria-hidden="true"
        ></div>
      </div>
    </div>
  </div>

  <!-- scrollMaxHeight: заголовки вкладок остаются на месте, прокручивается только содержимое -->
  <div class="col-span-12">
    <component :is="props.scrollMaxHeight ? scrollFadeContainer : 'div'" v-bind="scrollProps">
    <div class="tab-body" :style="{ height: currentHeight }">
      <div
        class="tab-slider"
        :style="{ transform: `translateX(-${Math.max(activeIndex, 0) * 100}%)` }"
      >
        <!--
          Неактивные панели остаются в DOM (для анимации сдвига), но помечены inert:
          их нельзя сфокусировать с клавиатуры и экранный диктор их не читает.
          Содержимое монтируется лениво — при первом открытии вкладки — и потом сохраняется.
        -->
        <div
          v-for="tab in props.tabs"
          :key="tab.name"
          :ref="(el) => setPanelRef(tab.name, el)"
          class="tab-body-item"
          role="tabpanel"
          :id="getPanelId(tab.name)"
          :aria-labelledby="getTabId(tab.name)"
          :inert="activeTab !== tab.name ? true : null"
          :aria-hidden="activeTab !== tab.name ? 'true' : null"
        >
          <component
            v-if="tab.component && (!props.lazy || visitedTabs.has(tab.name))"
            :is="tab.component"
            v-bind="tab.props"
          />
        </div>
      </div>
    </div>
    </component>
  </div>
</template>

<script setup>
import {
  ref,
  computed,
  watch,
  nextTick,
  onMounted,
  onBeforeUnmount,
  getCurrentInstance,
} from "vue";
import scrollFadeContainer from "./scrollFadeContainer.vue";

/**
 * Вкладки.
 *
 * Элемент tabs: {
 *   name, title, icon?, component?, props?, className?,
 *   badge?       — короткое значение справа от названия (например, «1/3»),
 *   badgeClass?  — класс цвета бейджа (text-success, text-warning…),
 *   badgeLabel?  — полный текст бейджа для подсказки и экранного диктора
 * }
 */
const props = defineProps({
  tabs: {
    type: Array,
    required: true,
  },
  activeTabIndex: {
    type: Number,
    required: false,
    default: 0,
  },
  showTabHeader: {
    type: Boolean,
    required: false,
    default: true,
  },
  // Монтировать содержимое вкладки только при первом открытии
  lazy: {
    type: Boolean,
    required: false,
    default: true,
  },
  // Выравнивание заголовков на десктопе: start | end
  align: {
    type: String,
    required: false,
    default: "end",
  },
  // Высота области под вкладками вместе с заголовками (например, "80vh").
  // Задана — заголовки всегда видны, а содержимое прокручивается в scrollFadeContainer
  scrollMaxHeight: {
    type: String,
    required: false,
    default: null,
  },
});

const emit = defineEmits(["update:activeTabIndex", "change"]);

const instance = getCurrentInstance();
const tabsId = `tabs-${instance?.uid ?? "group"}`;

const headerRef = ref(null);
const headerBlockRef = ref(null);

// Высота заголовков — содержимому остаётся scrollMaxHeight минус она (и отступ сетки)
const headerBlockHeight = ref(0);

const scrollProps = computed(() =>
  props.scrollMaxHeight
    ? {
        maxHeight: `calc(${props.scrollMaxHeight} - ${headerBlockHeight.value}px - 1.5rem)`,
        fadeSize: 40,
      }
    : {},
);
const tabButtonRefs = ref({});
const panelRefs = ref({});

/* ---------- Активная вкладка ---------- */

const getInitialActiveTab = () => {
  if (!props.tabs.length) {
    return null;
  }

  const safeIndex = Math.min(
    Math.max(Number(props.activeTabIndex) || 0, 0),
    props.tabs.length - 1,
  );

  return props.tabs[safeIndex].name;
};

const activeTab = ref(getInitialActiveTab());

// Вкладки, которые уже открывали (их содержимое смонтировано и сохраняется)
const visitedTabs = ref(new Set(activeTab.value ? [activeTab.value] : []));

const activeIndex = computed(() =>
  props.tabs.findIndex((tab) => tab.name === activeTab.value),
);

const selectTab = (tabName) => {
  if (activeTab.value === tabName) return;
  activeTab.value = tabName;
};

watch(
  () => props.activeTabIndex,
  () => {
    activeTab.value = getInitialActiveTab();
  },
);

watch(
  () => props.tabs.map((tab) => tab.name).join("|"),
  () => {
    if (!props.tabs.length) {
      activeTab.value = null;
      return;
    }

    if (!props.tabs.some((tab) => tab.name === activeTab.value)) {
      activeTab.value = getInitialActiveTab();
    }

    nextTick(updateSliderPosition);
  },
);

watch(activeTab, (tabName) => {
  if (tabName) {
    visitedTabs.value = new Set([...visitedTabs.value, tabName]);
  }

  sliderAnimated.value = true;
  updateSliderPosition();
  scrollActiveTabIntoView();
  nextTick(updateHeight);

  emit("update:activeTabIndex", activeIndex.value);
  emit("change", tabName);
});

/* ---------- Высота области содержимого ---------- */

const currentHeight = ref("auto");

const updateHeight = () => {
  const activePanel = panelRefs.value[activeTab.value];
  if (activePanel) {
    currentHeight.value = `${activePanel.offsetHeight}px`;
  }
};

/* ---------- Подложка активной вкладки ---------- */

const sliderWidth = ref(0);
const sliderHeight = ref(0);
const sliderLeft = ref(0);
const sliderTop = ref(0);
const sliderReady = ref(false); // скрыта, пока не измерена (без «выезда» из нулевой ширины)
const sliderAnimated = ref(false); // первое позиционирование — без анимации

const updateSliderPosition = () => {
  nextTick(() => {
    const activeBtn = tabButtonRefs.value[activeTab.value];
    if (!activeBtn) return;

    sliderWidth.value = activeBtn.offsetWidth;
    sliderHeight.value = activeBtn.offsetHeight;
    sliderLeft.value = activeBtn.offsetLeft;
    sliderTop.value = activeBtn.offsetTop;
    sliderReady.value = activeBtn.offsetWidth > 0;
  });
};

const sliderStyle = computed(() => ({
  width: `${sliderWidth.value}px`,
  height: `${sliderHeight.value}px`,
  transform: `translate(${sliderLeft.value}px, ${sliderTop.value}px)`,
}));

// Если заголовки не помещаются и прокручиваются — показываем активный
const scrollActiveTabIntoView = () => {
  nextTick(() => {
    tabButtonRefs.value[activeTab.value]?.scrollIntoView?.({
      block: "nearest",
      inline: "nearest",
      behavior: prefersReducedMotion() ? "auto" : "smooth",
    });
  });
};

const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/* ---------- Отслеживание размеров ---------- */

// Один observer на заголовки и панели: подложка пересчитывается при любом изменении
// ширины кнопок (шрифты, смена языка, бейджи), высота — при изменении активной панели
let resizeObserver = null;

if (typeof window !== "undefined" && "ResizeObserver" in window) {
  resizeObserver = new ResizeObserver((entries) => {
    let headerChanged = false;

    for (const entry of entries) {
      if (entry.target === headerRef.value) {
        headerChanged = true;
        continue;
      }

      if (entry.target === panelRefs.value[activeTab.value]) {
        updateHeight();
      }
    }

    if (headerChanged) {
      updateSliderPosition();
      headerBlockHeight.value = headerBlockRef.value?.offsetHeight || 0;
    }
  });
}

const setPanelRef = (tabName, element) => {
  const previous = panelRefs.value[tabName];

  if (previous && previous !== element) {
    resizeObserver?.unobserve(previous);
  }

  if (!element) {
    delete panelRefs.value[tabName];
    return;
  }

  if (previous !== element) {
    panelRefs.value[tabName] = element;
    resizeObserver?.observe(element);
  }
};

const setTabButtonRef = (tabName, element) => {
  if (!element) {
    delete tabButtonRefs.value[tabName];
    return;
  }

  tabButtonRefs.value[tabName] = element;
};

/* ---------- Клавиатура (паттерн WAI-ARIA Tabs) ---------- */

const getTabId = (tabName) => `${tabsId}-tab-${tabName}`;
const getPanelId = (tabName) => `${tabsId}-panel-${tabName}`;

const handleTabKeydown = (event, currentTabName) => {
  const tabNames = props.tabs.map((tab) => tab.name);
  const currentIndex = tabNames.indexOf(currentTabName);

  if (currentIndex === -1) {
    return;
  }

  let nextIndex = currentIndex;

  if (event.key === "ArrowRight" || event.key === "ArrowDown") {
    nextIndex = (currentIndex + 1) % tabNames.length;
  } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
    nextIndex = (currentIndex - 1 + tabNames.length) % tabNames.length;
  } else if (event.key === "Home") {
    nextIndex = 0;
  } else if (event.key === "End") {
    nextIndex = tabNames.length - 1;
  } else {
    return;
  }

  event.preventDefault();

  const nextTabName = tabNames[nextIndex];
  selectTab(nextTabName);
  nextTick(() => tabButtonRefs.value[nextTabName]?.focus());
};

/* ---------- Жизненный цикл ---------- */

onMounted(() => {
  if (headerRef.value) {
    resizeObserver?.observe(headerRef.value);
  }

  updateHeight();
  updateSliderPosition();
  headerBlockHeight.value = headerBlockRef.value?.offsetHeight || 0;

  // Без ResizeObserver (очень старые браузеры) — хотя бы по изменению окна
  if (!resizeObserver && typeof window !== "undefined") {
    window.addEventListener("resize", updateSliderPosition);
  }
});

onBeforeUnmount(() => {
  resizeObserver?.disconnect();

  if (typeof window !== "undefined") {
    window.removeEventListener("resize", updateSliderPosition);
  }
});
</script>
