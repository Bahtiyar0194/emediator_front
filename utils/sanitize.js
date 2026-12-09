import sanitizeHtml from "sanitize-html";

export function sanitize(input) {
    return sanitizeHtml(input, {
        allowedTags: [
            "b",
            "i",
            "u",
            "s",
            "em",
            "strong",
            "a",
            "p",
            "ul",
            "ol",
            "li",
            "br",
            "span",
            "h1",
            "h2",
            "h3",
            "h4",
            "h5",
            "h6",
            "blockquote",
            "code",
            "pre",
            "img",
            "table",
            // Таблицы из редактора: объединённые ячейки и ширина колонок
            "thead",
            "tbody",
            "colgroup",
            "col",
            "tr",
            "th",
            "td"
        ],
        allowedStyles: {
            "*": {
                // Разрешенные CSS-свойства
                color: [/^#[0-9a-fA-F]{3,6}$/, /^rgb\(/, /^rgba\(/],
                "background-color": [/^#[0-9a-fA-F]{3,6}$/, /^rgb\(/, /^rgba\(/],
                "text-align": [/^left$/, /^right$/, /^center$/, /^justify$/],
                "font-size": [/^\d+(?:px|em|rem|%)$/],
                width: [/^\d+(?:\.\d+)?(?:px|%)$/],
                "min-width": [/^\d+(?:\.\d+)?px$/],
            },
        },
        allowedAttributes: {
            a: ["href", "title", "target"],
            img: ["src", "alt", "width", "height"],
            span: ["class", "style"],
            p: ["style"],
            div: ["style"],
            table: ["style", "width"],
            col: ["style"],
            td: ["colspan", "rowspan", "colwidth", "style"],
            th: ["colspan", "rowspan", "colwidth", "style"],
            h1: ["style"],
            h2: ["style"],
            h3: ["style"],
            h4: ["style"],
            h5: ["style"],
            h6: ["style"]
        },

        allowedIframeHostnames: ["www.youtube.com"],
    });
}