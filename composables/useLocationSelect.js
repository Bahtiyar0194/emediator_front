import { markRaw, ref, toRaw, watch } from "vue";

// Выпадающие списки населённого пункта по дереву locations (область → район → …).
// Дерево — справочник только для чтения: списки уровней не делаем реактивными
// (markRaw), а путь к выбранному пункту ищем без прокси.
export function useLocationSelect({
    treeRef,          // locations
    modelRef,         // объект адреса { id, is_district, … }
}) {
    const selections = ref([]);

    const rawTree = () => toRaw(treeRef.value);
    const rawList = (list) => markRaw(toRaw(list || []));

    // id, который записал сам выбор в списках: на него watch ниже не реагирует —
    // списки уже в нужном состоянии
    let ownId;

    // 🔹 Инициализация первого уровня
    const init = () => {
        const tree = rawTree();
        if (!Array.isArray(tree) || !tree.length) return;

        selections.value = [
            {
                options: rawList(tree[0].childs),
                selectedId: "",
            },
        ];

        if (modelRef.value) {
            restore();
        }
    };

    // 🔹 Выбор значения
    const onSelect = (levelIndex) => {
        const selectedLevel = selections.value[levelIndex];

        const selectedOption = selectedLevel.options.find(
            (opt) => opt.location_id === selectedLevel.selectedId
        );

        // Удаляем уровни ниже
        selections.value.splice(levelIndex + 1);

        if (selectedOption?.childs?.length) {
            selections.value.push({
                options: rawList(selectedOption.childs),
                selectedId: "",
            });

            ownId = null;
            modelRef.value = {
                ...modelRef.value,
                id: null,
                is_district: false,
            };
        } else {
            ownId = selectedLevel.selectedId;
            modelRef.value = {
                ...modelRef.value,
                id: selectedLevel.selectedId,
                is_district: selectedOption?.location_type_slug === 'district',
            };
        }
    };

    // 🔹 Восстановление при редактировании (и при подстановке адреса поиском по ИИН)
    let isRestoring = false;

    const restore = () => {
        if (isRestoring) return;

        const targetId = modelRef.value?.id;
        if (!targetId) return;

        isRestoring = true;

        const buildPath = (nodes, path = []) => {
            for (const node of nodes) {
                const newPath = [...path, node];

                if (node.location_id === targetId) {
                    return newPath;
                }

                if (node.childs?.length) {
                    const result = buildPath(node.childs, newPath);
                    if (result) return result;
                }
            }
            return null;
        };

        const root = rawTree()?.[0]?.childs || [];
        const path = buildPath(root);
        if (!path) {
            isRestoring = false;
            return;
        }

        let currentOptions = root;

        selections.value = path.map((node) => {
            const level = {
                options: rawList(currentOptions),
                selectedId: node.location_id,
            };

            currentOptions = node.childs || [];
            return level;
        });

        const lastNode = path[path.length - 1];
        const newIsDistrict = lastNode.location_type_slug === 'district';

        if (modelRef.value?.is_district !== newIsDistrict) {
            modelRef.value = {
                ...modelRef.value,
                is_district: newIsDistrict,
            };
        }

        isRestoring = false;
    };

    // 🔥 ВАЖНО: синхронизация при изменении model — только если адрес поменяли извне
    // (подставлен поиском по ИИН, форма сброшена). Свой выбор не перестраивает списки:
    // иначе смена области после полного выбора сбрасывала бы её обратно
    watch(
        () => modelRef.value?.id,
        (val) => {
            if (val === ownId) return;
            ownId = undefined;

            if (!val) {
                init();
            } else {
                restore();
            }
        }
    );

    // 🔥 ВАЖНО: синхронизация при смене дерева (в том числе первая загрузка)
    watch(
        () => treeRef.value,
        () => {
            init();
        },
        { immediate: true }
    );

    return {
        selections,
        init,
        onSelect,
        restore,
    };
}
