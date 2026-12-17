<template>
  <section class="card cabinet-card cabinet-photo">
    <userAvatar :padding="0" :className="'w-24 h-24 text-3xl'" :user="authUser" />

    <div class="min-w-0 flex-1">
      <p class="cabinet-name">{{ fullName }}</p>
      <p class="text-sm text-inactive mb-3">{{ $t("pages.profile.name_hint") }}</p>

      <div class="flex flex-wrap items-center gap-2">
        <button type="button" class="btn btn-sm btn-light" :disabled="busy" @click="input?.click()">
          <i class="pi" :class="busy ? 'pi-spin pi-spinner' : 'pi-camera'" aria-hidden="true"></i>
          {{ $t(authUser?.avatar ? "pages.profile.photo.change" : "pages.profile.photo.add") }}
        </button>
        <button v-if="authUser?.avatar" type="button" class="btn btn-sm btn-light" :disabled="busy" @click="remove">
          <i class="pi pi-trash" aria-hidden="true"></i>
          {{ $t("pages.profile.photo.remove") }}
        </button>
      </div>
      <p class="field-hint mt-2">
        <i class="pi pi-info-circle" aria-hidden="true"></i>
        {{ $t("pages.profile.photo.hint") }}
      </p>

      <input
        ref="input"
        type="file"
        accept="image/jpeg,image/png"
        class="hidden"
        tabindex="-1"
        :aria-label="$t('pages.profile.photo.add')"
        @change="upload"
      />
    </div>
  </section>
</template>

<script setup>
import { computed, ref } from "vue";
import userAvatar from "../ui/userAvatar.vue";
import { squarePhoto } from "../../utils/imageFile";

const authUser = useSanctumUser();
const { $axiosPlugin } = useNuxtApp();
const { t, localeProperties } = useI18n();
const toast = useToast();

const input = ref(null);
const busy = ref(false);

const fullName = computed(() =>
  [authUser.value?.last_name, authUser.value?.first_name, authUser.value?.given_name].filter(Boolean).join(" "),
);

// Сразу меняем фото и в шапке: пользователь общий для всего кабинета
const setAvatar = (avatar) => {
  authUser.value = { ...authUser.value, avatar };
};

const upload = async (event) => {
  const file = event.target.files?.[0];
  event.target.value = ""; // тот же файл можно выбрать снова
  if (!file) return;

  busy.value = true;

  try {
    let photo;
    try {
      photo = await squarePhoto(file);
    } catch {
      toast.error({ title: t("pages.profile.photo.invalid") });
      return;
    }

    const form = new FormData();
    form.append("photo", photo, "photo.jpg");
    form.append("lang", localeProperties.value.code);
    setAvatar((await $axiosPlugin.post("/cabinet/avatar", form)).data.avatar);
    toast.success({ title: t("pages.profile.photo.saved") });
  } catch (err) {
    toast.error({ title: err?.response?.data?.message || t("an_error_occurred") });
  } finally {
    busy.value = false;
  }
};

const remove = async () => {
  busy.value = true;

  try {
    await $axiosPlugin.post("/cabinet/avatar/delete");
    setAvatar(null);
  } catch {
    toast.error({ title: t("an_error_occurred") });
  } finally {
    busy.value = false;
  }
};
</script>
