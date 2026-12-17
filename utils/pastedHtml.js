/**
 * Очистка текста, вставленного из Word, Google Документов и с сайтов.
 *
 * Остаются: абзацы, заголовки, списки, таблицы, жирный/курсив/подчёркнутый/зачёркнутый
 * и выравнивание. Убираются шрифты, размеры, цвета, ссылки и картинки.
 */

const HEADING_OR_BLOCK = /^(p|h[1-6]|div|li|td|th)$/;
const ALIGNS = ["left", "center", "right", "justify"];

// Стиль строкой, а не через element.style: свойства mso-* браузер отбрасывает
const styleOf = (element) => {
  const result = {};

  for (const declaration of (element.getAttribute("style") || "").split(";")) {
    const colon = declaration.indexOf(":");
    if (colon === -1) continue;
    result[declaration.slice(0, colon).trim().toLowerCase()] = declaration
      .slice(colon + 1)
      .trim()
      .toLowerCase();
  }

  return result;
};

// Word описывает часть оформления классами (p.MsoTitle { text-align: center })
const classStyles = (doc) => {
  const rules = new Map();

  doc.querySelectorAll("style").forEach((style) => {
    for (const [, selectors, body] of style.textContent.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const align = body.match(/text-align\s*:\s*(\w+)/i)?.[1]?.toLowerCase();
      const bold = /font-weight\s*:\s*bold/i.test(body);
      if (!align && !bold) continue;

      for (const [, name] of selectors.matchAll(/(?:^|[\s,])(?:p|li|div)\.([\w-]+)(?=\s*(?:,|$))/g)) {
        rules.set(name, { align, bold });
      }
    }
  });

  return rules;
};

const unwrap = (element) => element.replaceWith(...element.childNodes);

// Содержимое элемента — внутрь <strong>, <em>…
const wrapContent = (doc, element, tag) => {
  const wrapper = doc.createElement(tag);
  wrapper.append(...element.childNodes);
  element.append(wrapper);
};

// Номер пункта списка Word — это текст: «1.1.» и неразрывные пробелы после него.
// Маркеры набраны символами особых шрифтов (·, §, o) — без шрифта их не узнать
const cleanListLabels = (doc) => {
  doc.querySelectorAll("[style]").forEach((element) => {
    if (!/mso-list\s*:\s*ignore/i.test(element.getAttribute("style"))) return;

    const label = element.textContent.replace(/[\s ]+/g, "");
    const isBullet = label.length === 1 && !/^[\p{L}\p{N}]$/u.test(label);
    const isCourierBullet = label === "o" && /courier/i.test(element.outerHTML);

    element.replaceWith(label ? `${isBullet || isCourierBullet ? "•" : label} ` : "");
  });
};

export const cleanPastedHtml = (html) => {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const rules = classStyles(doc);

  cleanListLabels(doc);

  doc.querySelectorAll("style, script, meta, link, title, img, svg, object").forEach((el) => el.remove());

  doc.body.querySelectorAll("*").forEach((element) => {
    const tag = element.localName;
    const style = styleOf(element);
    const fromClass = [...element.classList].map((name) => rules.get(name)).find(Boolean);
    const weight = style["font-weight"];
    const isBold = /^(bold|bolder|[6-9]00)$/.test(weight || "") || (!weight && fromClass?.bold);

    const align = [style["text-align"], element.getAttribute("align")?.toLowerCase(), fromClass?.align]
      .find((value) => ALIGNS.includes(value));

    const listStart = tag === "ol" ? element.getAttribute("start") : null;
    const spans = ["colspan", "rowspan"].map((name) => [name, element.getAttribute(name)]);

    for (const { name } of [...element.attributes]) element.removeAttribute(name);

    if (HEADING_OR_BLOCK.test(tag) && align) element.style.textAlign = align;
    if (listStart) element.setAttribute("start", listStart);
    if (tag === "td" || tag === "th") {
      spans.forEach(([name, value]) => value && element.setAttribute(name, value));
    }

    // Google Документы оборачивают весь текст в <b style="font-weight: normal">
    if ((tag === "b" || tag === "strong") && /^(normal|[1-5]00)$/.test(weight || "")) {
      unwrap(element);
      return;
    }

    if (tag === "a") {
      unwrap(element);
      return;
    }

    if (tag === "span" || tag === "p" || tag === "font") {
      const decoration = `${style["text-decoration"] || ""} ${style["text-decoration-line"] || ""}`;

      if (isBold) wrapContent(doc, element, "strong");
      if (style["font-style"] === "italic") wrapContent(doc, element, "em");
      if (decoration.includes("underline")) wrapContent(doc, element, "u");
      if (decoration.includes("line-through")) wrapContent(doc, element, "s");
    }
  });

  return doc.body.innerHTML;
};
