import { computed, h, ref, shallowRef, defineAsyncComponent } from "vue";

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
    t = (key) => key,  // перевод для заглушки загрузки и ошибки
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

    // Пока форма типа грузится — заглушка (не пустое место)
    const TypeFormLoading = {
        name: "TypeFormLoading",
        render: () =>
            h("div", { class: "col-span-12 type-form-state", role: "status", "aria-busy": "true" }, [
                h("i", { class: "ph ph-spin ph-spinner-gap", "aria-hidden": "true" }),
                h("span", t("pages.documents.agreement.type_form.loading")),
            ]),
    };

    // Открытие формы выбранного типа
    const openComponent = (componentName) => {
        // Не загрузилась (сеть, обновление сайта) — сообщение и повтор, а не пустота
        const TypeFormError = {
            name: "TypeFormError",
            render: () =>
                h("div", { class: "col-span-12 type-form-state error", role: "alert" }, [
                    h("i", { class: "ph ph-warning-circle", "aria-hidden": "true" }),
                    h("span", t("pages.documents.agreement.type_form.error")),
                    h(
                        "button",
                        { type: "button", class: "btn btn-sm btn-light", onClick: () => openComponent(componentName) },
                        [h("i", { class: "ph ph-arrows-clockwise" }), " ", t("pages.auth.sign.retry")],
                    ),
                ]),
        };

        currentComponent.value = defineAsyncComponent({
            loader: () => import(`../components/documents/types/${componentName}.vue`),
            loadingComponent: TypeFormLoading,
            errorComponent: TypeFormError,
            delay: 150,
            timeout: 20000,
        });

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
