// Ошибки полей формы (ответ валидации Laravel: { "путь.к.полю": ["текст"] }).
//
// errorText(key, value, base):
//   key   — полный ключ ошибки ("agreement_parties.0.iin"),
//   value — текущее значение поля,
//   base  — ключ перевода поля ("form.iin").
// Пустое поле — «Заполните …» (base.required); заполненное, но отклонённое сервером —
// «неверный формат» (base.invalid), если такой текст есть.
export const useFieldError = (errorsRef) => {
  const { t, te } = useI18n();

  const hasError = (key) => Boolean(errorsRef.value?.[key]);

  const errorText = (key, value, base) => {
    if (!hasError(key)) return null;

    const filled =
      value !== null && value !== undefined && String(value).trim() !== "";

    return t(filled && te(`${base}.invalid`) ? `${base}.invalid` : `${base}.required`);
  };

  return { hasError, errorText };
};
