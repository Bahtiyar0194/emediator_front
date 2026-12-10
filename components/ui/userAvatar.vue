<template>
    <div class="user-avatar" :style="wrapperStyle">
        <template v-if="props.isChecked && props.isChecked === true">
            <div class="user-avatar-inner bg-success text-white"
                :class="props.className ? props.className : ''">
                <i class="pi pi-check"></i>
            </div>
        </template>
        <template v-else>
            <!-- Картинка, а не фон: у <img> есть ленивая загрузка — фото грузится, когда
                 аватар подходит к экрану (в списке медиаторов их сотни, каждый — запрос к серверу).
                 Не загрузилось — инициалы -->
            <img v-if="user.avatar && !avatarFailed"
                :src="avatarUrl"
                alt=""
                loading="lazy"
                decoding="async"
                class="user-avatar-inner object-cover" :class="props.className ? props.className : ''"
                @error="avatarFailed = true">

            <!-- Инициалы на цвете, который стабильно зависит от имени: у каждого свой -->
            <div v-else class="user-avatar-inner user-avatar-initials" :style="initialsStyle"
                :class="props.className ? props.className : ''">
                {{ initials }}
            </div>
        </template>
    </div>
</template>

<script setup>
import { computed, ref, watch } from "vue";
import { useRuntimeConfig } from "nuxt/app";
const config = useRuntimeConfig();

const props = defineProps({
    user: {
        type: Object,
        required: true
    },
    padding: {
        type: Number,
        required: false
    },
    className: {
        type: String,
        required: false
    },
    isChecked: {
        type: Boolean,
        required: false
    },
    // Одна буква вместо двух — для маленьких и перекрывающихся аватаров (стопка сторон)
    singleInitial: {
        type: Boolean,
        default: false
    }
});

const avatarUrl = computed(() => `${config.public.apiBase}/auth/get_avatar/${props.user.avatar}`);

// Фото не загрузилось (удалено, нет сети) — показываем инициалы; другое фото — пробуем снова
const avatarFailed = ref(false);
watch(() => props.user?.avatar, () => {
    avatarFailed.value = false;
});

const wrapperStyle = computed(() => {
    const paddingValue = Number(props.padding);

    return {
        padding: Number.isFinite(paddingValue) && paddingValue >= 0
            ? `${paddingValue * 0.25}rem`
            : "0.125rem",
    };
});

const initials = computed(() => {
    const last = props.user?.last_name?.charAt(0) || "";
    const first = props.user?.first_name?.charAt(0) || "";

    return (props.singleInitial ? last || first : `${last}${first}`).toUpperCase();
});

// Спокойные насыщенные цвета, на которых читается белый текст
const AVATAR_COLORS = ["#3b82f6", "#8b5cf6", "#ec4899", "#f97316", "#14b8a6", "#22c55e", "#0ea5e9", "#6366f1"];

const initialsStyle = computed(() => {
    const key = `${props.user?.last_name || ""}${props.user?.first_name || ""}`;
    let hash = 0;

    for (const char of key) {
        hash = (hash * 31 + char.codePointAt(0)) >>> 0;
    }

    return { backgroundColor: AVATAR_COLORS[hash % AVATAR_COLORS.length] };
});
</script>
