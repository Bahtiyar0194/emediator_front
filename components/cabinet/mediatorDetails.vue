<template>
  <!-- Анкета медиатора для чтения. current — действующие данные: отличия от них отмечены -->
  <dl class="mediator-details">
    <div v-for="row in rows" :key="row.key" class="mediator-details-row" :class="{ changed: row.changed }">
      <dt>{{ row.label }}</dt>
      <dd>
        <a v-if="row.link" :href="row.value" target="_blank" rel="noopener noreferrer nofollow">{{ row.value }}</a>
        <span v-else class="whitespace-pre-line">{{ row.value || "—" }}</span>
        <span v-if="row.changed" class="mediator-details-was">
          {{ $t("pages.profile.details.was", { value: row.was || "—" }) }}
        </span>
      </dd>
    </div>
  </dl>
</template>

<script setup>
import { computed } from "vue";

const props = defineProps({
  data: { type: Object, required: true },
  current: { type: Object, default: null },
  // id населённого пункта → название
  locations: { type: Object, default: () => ({}) },
  // Приложен новый скан сертификата
  newCertificate: { type: Boolean, default: false },
  // Только отличия от действующих данных
  onlyChanged: { type: Boolean, default: false },
});

const { t } = useI18n();

const FIELDS = [
  "association_name_short",
  "association_name_full",
  "cert_num",
  "cert_date",
  "registry_url",
  "location_id",
  "languages",
  "specializations",
  "about",
];

const text = (key, value) => {
  if (value === null || value === undefined || value === "") return "";
  if (key === "cert_date") return String(value).slice(0, 10).split("-").reverse().join(".");
  if (key === "location_id") return props.locations[value] || "";
  if (key === "languages" || key === "specializations") {
    return value.map((item) => t(`pages.profile.${key}.${item}`)).join(", ");
  }
  return String(value);
};

const rows = computed(() => {
  const list = FIELDS.map((key) => {
    const value = text(key, props.data[key]);
    const was = props.current ? text(key, props.current[key]) : value;

    return {
      key,
      label: t(`pages.profile.fields.${key}`),
      value,
      was,
      changed: value !== was,
      link: key === "registry_url" && /^https?:\/\//i.test(value),
    };
  });

  // Замену скана показываем отдельной строкой: сам файл открывается кнопкой
  if (props.current && props.newCertificate) {
    list.splice(4, 0, {
      key: "certificate",
      label: t("pages.profile.details.certificate"),
      value: t("pages.profile.details.new_certificate"),
      was: t(props.current.has_certificate ? "pages.profile.details.old_certificate" : "pages.profile.details.no_certificate"),
      changed: true,
      link: false,
    });
  }

  return props.onlyChanged ? list.filter((row) => row.changed) : list;
});
</script>
