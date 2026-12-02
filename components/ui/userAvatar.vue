<template>
    <div class="user-avatar" :style="wrapperStyle">
        <template v-if="props.isChecked && props.isChecked === true">
            <div class="user-avatar-inner bg-success text-white"
                :class="props.className ? props.className : ''">
                <i class="pi pi-check"></i>
            </div>
        </template>
        <template v-else>
            <div v-if="user.avatar"
                :style="{ 'backgroundImage': 'url(' + config.public.apiBase + '/auth/get_avatar/' + props.user.avatar + ')' }"
                class="user-avatar-inner bg-cover bg-no-repeat bg-center" :class="props.className ? props.className : ''">
            </div>

            <!-- Инициалы на цвете, который стабильно зависит от имени: у каждого свой -->
            <div v-else class="user-avatar-inner user-avatar-initials" :style="initialsStyle"
                :class="props.className ? props.className : ''">
                {{ initials }}
            </div>
        </template>
    </div>
</template>

<script setup>
import { computed } from "vue";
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
    }
});

const wrapperStyle = computed(() => {
    const paddingValue = Number(props.padding);

    return {
        padding: Number.isFinite(paddingValue) && paddingValue >= 0
            ? `${paddingValue * 0.25}rem`
            : "0.125rem",
    };
});

const initials = computed(() =>
    `${props.user?.last_name?.charAt(0) || ""}${props.user?.first_name?.charAt(0) || ""}`.toUpperCase()
);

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
