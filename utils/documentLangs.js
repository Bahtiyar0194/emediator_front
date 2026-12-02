// Языки, на которых составляются документы (договор, соглашение).
// Названия — на самих языках, чтобы их узнавали независимо от языка интерфейса;
// short — пометка языка шаблона в списках.
export const documentLangs = [
  { code: "ru", name: "Русский", short: "Рус" },
  { code: "kk", name: "Қазақша", short: "Қаз" },
];

// Название шаблона с пометкой языка: «Аренда (Рус)»
export const templateLabel = (template) => {
  const lang = documentLangs.find((l) => l.code === template?.lang) || documentLangs[0];

  return `${template?.template_name ?? ""} (${lang.short})`;
};
