/**
 * Документ свободным текстом: вместо дерева пунктов — один элемент
 * { free: true, content: "<весь текст>" }. Режим хранится в самом тексте, поэтому
 * одинаково работает в соглашении, договоре и шаблонах (на сервере — PointHtml::isFree).
 */
import { newPointId } from "../composables/usePointEditor";

export const isFreeText = (points) => points?.[0]?.free === true;

export const createFreeText = (content = "") => [
  { point_id: newPointId(), free: true, content, children: [] },
];

const plain = (html) => String(html || "").replace(/<[^>]*>|&nbsp;|\s/g, "");

// Есть ли в тексте хоть что-то (таблица — тоже текст)
export const hasText = (points) =>
  (points || []).some(
    (point) =>
      /<table\b/i.test(point.content || "") || plain(point.content) !== "" || hasText(point.children),
  );

// Текст вместе с оформлением: чтобы понять, правили ли типовой текст или шаблон
const fingerprint = (points) =>
  (points || []).map((point) => [point.content || "", fingerprint(point.children)]);

export const sameText = (a, b) =>
  isFreeText(a) === isFreeText(b) &&
  JSON.stringify(fingerprint(a)) === JSON.stringify(fingerprint(b));

/**
 * Типовые пункты одним текстом: номера «1.», «1.1.» становятся частью текста,
 * как в обычном договоре из Word. Разделы — жирным по центру, как в PDF.
 */
export const pointsToFreeHtml = (points) => {
  const doc = new DOMParser().parseFromString("", "text/html");
  const result = [];

  const walk = (list, prefix) => {
    (list || []).forEach((point, index) => {
      const num = `${prefix}${index + 1}.`;
      const box = doc.createElement("div");
      box.innerHTML = point.content || "";

      // Типовой пункт — строка без абзаца; если абзац есть, номер ставим внутрь него
      let first = box.firstElementChild;
      if (box.firstChild !== first || first?.localName !== "p") {
        first = doc.createElement("p");
        first.append(...box.childNodes);
        box.append(first);
      }

      const isSection = !prefix && point.children?.length > 0;
      first.style.textAlign = isSection ? "center" : "justify";

      // Номер раздела — тоже жирный
      const bold = isSection && first.firstElementChild?.localName === "strong";
      (bold ? first.firstElementChild : first).prepend(`${num} `);

      result.push(box.innerHTML);
      walk(point.children, num);
    });
  };

  walk(points, "");

  return result.join("");
};
