import { computed, ref, shallowRef, defineAsyncComponent } from "vue";

/**
 * Выбор типа соглашения из дерева «отрасль права → раздел → тип».
 * Дерево разворачивается в плоский список конечных типов (у которых есть форма):
 * каждый показывается карточкой, а путь до него — подписью («Гражданское право › Аренда»).
 */
export function useAgreementTypeSelect({
    treeRef,       // agreementTypes
    modeRef,
    modelRef,      // docData
    errorsRef,     // errors
    modelKey = "agreement_type_id",
}) {
    const currentComponent = shallowRef(null);
    const modalProps = ref({});

    // Конечные типы в порядке дерева: { id, name, component, path: ['Гражданское право', 'Аренда'] }
    const leaves = computed(() => {
        const result = [];

        const walk = (nodes, path) => {
            for (const node of nodes || []) {
                if (node.childs?.length) {
                    walk(node.childs, [...path, node.agreement_type_name]);
                } else if (node.agreement_type_component) {
                    result.push({
                        id: node.agreement_type_id,
                        name: node.agreement_type_name,
                        component: node.agreement_type_component,
                        path,
                    });
                }
            }
        };

        walk(Array.isArray(treeRef.value) ? treeRef.value : [], []);

        return result;
    });

    const selectedLeaf = computed(
        () => leaves.value.find((leaf) => leaf.id === modelRef.value[modelKey]) || null,
    );

    // Открытие формы выбранного типа
    const openComponent = (componentName) => {
        currentComponent.value = defineAsyncComponent(
            () => import(`../components/documents/types/${componentName}.vue`)
        );

        modalProps.value = {
            errors: errorsRef,
            mode: modeRef,
            docData: modelRef,
        };
    };

    const select = (leaf) => {
        if (!leaf || leaf.id === modelRef.value[modelKey]) return;

        // Сначала закрываем прежнюю форму: она очищает свои данные (agreement_data) при закрытии
        currentComponent.value = null;
        modelRef.value[modelKey] = leaf.id;

        if (errorsRef.value?.[modelKey]) {
            delete errorsRef.value[modelKey];
        }

        openComponent(leaf.component);
    };

    // Инициализация и восстановление выбранного типа при редактировании
    const init = () => {
        currentComponent.value = null;

        if (selectedLeaf.value) {
            openComponent(selectedLeaf.value.component);
        }
    };

    return {
        leaves,
        selectedLeaf,
        currentComponent,
        modalProps,
        init,
        select,
    };
}
