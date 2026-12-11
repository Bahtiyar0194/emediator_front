// Казахстанский номер: цифры для tel:/wa.me и читаемый вид «+7 (747) 789-45-55».
// 87477894555 и 7477894555 приводим к 77477894555; остальное оставляем как есть.
export const phoneDigits = (value) => {
  let digits = String(value || "").replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("8")) digits = `7${digits.slice(1)}`;
  if (digits.length === 10) digits = `7${digits}`;
  return digits;
};

export const formatPhone = (value) => {
  const digits = phoneDigits(value);
  if (digits.length !== 11 || !digits.startsWith("7")) return String(value || "");
  return `+7 (${digits.slice(1, 4)}) ${digits.slice(4, 7)}-${digits.slice(7, 9)}-${digits.slice(9)}`;
};
