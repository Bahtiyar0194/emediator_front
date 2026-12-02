// Уникальный id для связки <label for> и поля (Vue 3.4 — без useId)
let counter = 0;

export const uniqueId = (prefix = "field") => `${prefix}-${++counter}`;
