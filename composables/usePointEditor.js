import { ref } from "vue";

/**
 * Общее состояние редактора пунктов (pointItem.vue) — одно на все карточки:
 * подсветку нового пункта включает карточка, из меню которой его добавили,
 * а полоса «Пункт удалён — Вернуть» должна пережить удаление самой карточки.
 */

// Длительности анимаций — те же значения передаются в CSS (--point-anim-ms)
export const POINT_HIGHLIGHT_MS = 1500;
export const POINT_REMOVE_MS = 400;

// Глубина вложенности: 1.2.3 — дальше на телефоне писать почти негде
export const POINT_MAX_DEPTH = 3;

// Пункт, который можно вернуть: { item, list, index, label, owner }
const lastRemoved = ref(null);
const highlighted = ref(new Set());
const removing = ref(new Set());

let lastPointId = 0;
let undoTimer = null;

// Числовой и строго возрастающий — уникален даже для пунктов, созданных в одну миллисекунду
export const newPointId = () => {
    lastPointId = Math.max(Date.now() * 1000, lastPointId + 1);
    return lastPointId;
};

export const createPoint = () => ({ point_id: newPointId(), content: "", children: [] });

// Глубина поддерева: пункт без подпунктов — 1
export const subtreeDepth = (node) =>
    1 + Math.max(0, ...(node.children || []).map(subtreeDepth));

export function usePointEditor() {
    const flash = (id) => {
        highlighted.value = new Set([...highlighted.value, id]);

        setTimeout(() => {
            const next = new Set(highlighted.value);
            next.delete(id);
            highlighted.value = next;
        }, POINT_HIGHLIGHT_MS);
    };

    const isHighlighted = (id) => highlighted.value.has(id);
    const isRemoving = (id) => removing.value.has(id);

    // Удаление по point_id (а не по номеру в списке: за время анимации список мог измениться)
    const remove = (list, id, { label, owner }) => {
        if (removing.value.has(id)) return;

        removing.value = new Set([...removing.value, id]);

        setTimeout(() => {
            const index = list.findIndex((p) => p.point_id === id);
            const next = new Set(removing.value);
            next.delete(id);
            removing.value = next;

            if (index === -1) return;

            const [item] = list.splice(index, 1);

            clearTimeout(undoTimer);
            lastRemoved.value = { item, list, index, label, owner };
            undoTimer = setTimeout(() => (lastRemoved.value = null), 15000);
        }, POINT_REMOVE_MS);
    };

    const undoRemove = () => {
        const removed = lastRemoved.value;
        if (!removed) return null;

        clearTimeout(undoTimer);
        lastRemoved.value = null;

        removed.list.splice(Math.min(removed.index, removed.list.length), 0, removed.item);
        flash(removed.item.point_id);

        return removed.item;
    };

    const dismissRemoved = () => {
        clearTimeout(undoTimer);
        lastRemoved.value = null;
    };

    return { lastRemoved, flash, isHighlighted, isRemoving, remove, undoRemove, dismissRemoved };
}
