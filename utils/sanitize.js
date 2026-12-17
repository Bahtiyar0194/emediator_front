/**
 * Очистка HTML пунктов и шапки документа перед v-html.
 *
 * На встроенном парсере браузера (DOMParser) по белому списку — как серверный
 * PointHtml. Раньше здесь была библиотека sanitize-html (около 244 КБ кода вместе
 * с postcss); правила перенесены без изменений:
 *   - теги не из списка удаляются, их текст остаётся;
 *   - script, style, SVG, MathML и подобные удаляются вместе с содержимым;
 *   - атрибуты — только разрешённые для тега, в style — только разрешённые свойства;
 *   - ссылки и картинки — только http(s), ftp, mailto, tel и относительные адреса;
 *   - комментарии удаляются.
 *
 * Документ из DOMParser неактивен: скрипты в нём не выполняются, картинки не грузятся.
 */

const ALLOWED_TAGS = new Set([
  "b", "i", "u", "s", "em", "strong", "a", "p", "ul", "ol", "li", "br", "span",
  "h1", "h2", "h3", "h4", "h5", "h6", "blockquote", "code", "pre", "img",
  // Таблицы из редактора: объединённые ячейки и ширина колонок
  "table", "thead", "tbody", "colgroup", "col", "tr", "th", "td",
]);

// Удаляются вместе с содержимым (их текст — не текст документа)
const DROP_WITH_CONTENT = new Set([
  "script", "style", "textarea", "option", "template",
  "iframe", "object", "embed", "svg", "math", "head", "title",
]);

const HEADING_ATTRS = ["style"];

const ALLOWED_ATTRIBUTES = {
  a: ["href", "title", "target"],
  img: ["src", "alt", "width", "height"],
  span: ["class", "style"],
  p: ["style"],
  ol: ["start"],
  table: ["style", "width"],
  col: ["style"],
  td: ["colspan", "rowspan", "colwidth", "style"],
  th: ["colspan", "rowspan", "colwidth", "style"],
  h1: HEADING_ATTRS,
  h2: HEADING_ATTRS,
  h3: HEADING_ATTRS,
  h4: HEADING_ATTRS,
  h5: HEADING_ATTRS,
  h6: HEADING_ATTRS,
};

// Разрешённые CSS-свойства и их значения
const ALLOWED_STYLES = {
  color: [/^#[0-9a-fA-F]{3,6}$/, /^rgb\(/, /^rgba\(/],
  "background-color": [/^#[0-9a-fA-F]{3,6}$/, /^rgb\(/, /^rgba\(/],
  "text-align": [/^left$/, /^right$/, /^center$/, /^justify$/],
  "font-size": [/^\d+(?:px|em|rem|%)$/],
  width: [/^\d+(?:\.\d+)?(?:px|%)$/],
  "min-width": [/^\d+(?:\.\d+)?px$/],
};

const URL_ATTRIBUTES = new Set(["href", "src"]);
const ALLOWED_SCHEMES = new Set(["http", "https", "ftp", "mailto", "tel"]);

const HTML_NAMESPACE = "http://www.w3.org/1999/xhtml";
const ELEMENT_NODE = 1;
const TEXT_NODE = 3;

// Схема адреса без пробелов и управляющих символов («java\tscript:» → javascript)
const isSafeUrl = (value) => {
  const compact = String(value).replace(/[\u0000-\u0020\u007f]/g, "");
  const scheme = compact.match(/^([a-z][a-z0-9+.-]*):/i);
  return !scheme || ALLOWED_SCHEMES.has(scheme[1].toLowerCase());
};

const cleanStyle = (style) =>
  String(style)
    .split(";")
    .map((declaration) => {
      const colon = declaration.indexOf(":");
      if (colon === -1) return null;

      const property = declaration.slice(0, colon).trim().toLowerCase();
      // !important проверке не мешает и сохраняется (как было в sanitize-html)
      const [, value, important] = declaration
        .slice(colon + 1)
        .trim()
        .match(/^(.*?)\s*(!important)?$/i);
      const rules = ALLOWED_STYLES[property];

      return rules && rules.some((rule) => rule.test(value))
        ? `${property}:${value}${important ? " !important" : ""}`
        : null;
    })
    .filter(Boolean)
    .join(";");

const cleanAttributes = (element, tag) => {
  const allowed = ALLOWED_ATTRIBUTES[tag] || [];

  for (const { name, value } of [...element.attributes]) {
    const lower = name.toLowerCase();

    if (!allowed.includes(lower)) {
      element.removeAttribute(name);
    } else if (lower === "style") {
      const style = cleanStyle(value);
      style ? element.setAttribute(name, style) : element.removeAttribute(name);
    } else if (URL_ATTRIBUTES.has(lower) && !isSafeUrl(value)) {
      element.removeAttribute(name);
    }
  }
};

const cleanChildren = (parent) => {
  for (const node of [...parent.childNodes]) {
    if (node.nodeType === TEXT_NODE) continue;

    // Комментарии, инструкции и прочее — не текст документа
    if (node.nodeType !== ELEMENT_NODE) {
      node.remove();
      continue;
    }

    const tag = node.localName;

    // SVG и MathML — целиком: смена пространства имён — известный способ обойти очистку
    if (DROP_WITH_CONTENT.has(tag) || node.namespaceURI !== HTML_NAMESPACE) {
      node.remove();
      continue;
    }

    cleanChildren(node);

    if (ALLOWED_TAGS.has(tag)) {
      cleanAttributes(node, tag);
    } else {
      // Неразрешённый тег убираем, его (уже очищенное) содержимое оставляем
      node.replaceWith(...node.childNodes);
    }
  }
};

// Без DOM (рендер на сервере) — только текст, без разметки
const escapeText = (html) =>
  String(html)
    .replace(/<[^>]*>/g, " ")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

export function sanitize(input) {
  const html = String(input ?? "");
  if (!html) return "";

  if (typeof DOMParser === "undefined") return escapeText(html);

  const body = new DOMParser().parseFromString(html, "text/html").body;
  if (!body) return "";

  cleanChildren(body);
  return body.innerHTML;
}
