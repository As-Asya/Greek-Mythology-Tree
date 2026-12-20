
import { showCharacter } from "./ui.js";

let cy = null;
let data = null;

let compareMode = false;
let compareFirst = null;
let compareSecond = null;

let selectedCharacterId = null;


// ========================================
// ПІДКЛЮЧЕННЯ ГРАФА
// ========================================

export function setGraph(graph, graphData) {
    cy = graph;
    data = graphData;
}


// ========================================
// ОТРИМАННЯ ДАНИХ
// ========================================

function getCharacter(id) {
    if (!data) return null;

    return data.characters.find(
        character => character.id === id
    ) || null;
}


function getRelationship(id) {
    if (!data) return null;

    return data.relationships.find(
        relationship => relationship.id === id
    ) || null;
}


function getParentIds(characterId) {
    const character = getCharacter(characterId);

    if (!character || !character.relationship) {
        return [];
    }

    const relationship = getRelationship(
        character.relationship
    );

    if (!relationship) return [];

    return relationship.partners || [];
}


// ========================================
// ПОШУК УСІХ ПРЕДКІВ
// ========================================

function getAncestors(characterId) {
    const ancestors = new Set();

    function walk(currentId) {
        const parentIds = getParentIds(currentId);

        parentIds.forEach(parentId => {
            if (ancestors.has(parentId)) return;

            ancestors.add(parentId);
            walk(parentId);
        });
    }

    walk(characterId);

    return ancestors;
}


// ========================================
// ОТРИМАННЯ РОДОВОДУ
// ========================================

function getLineageElements(characterId) {
    const characterIds = new Set([
        characterId,
        ...getAncestors(characterId)
    ]);

    const relationshipIds = new Set();

    characterIds.forEach(id => {
        const character = getCharacter(id);

        if (character && character.relationship) {
            relationshipIds.add(
                `relationship-${character.relationship}`
            );
        }
    });

    const visibleNodeIds = new Set([
        ...characterIds,
        ...relationshipIds
    ]);

    return cy.elements().filter(element => {
        if (element.isNode()) {
            return visibleNodeIds.has(element.id());
        }

        const sourceId = element.source().id();
        const targetId = element.target().id();

        return (
            visibleNodeIds.has(sourceId) &&
            visibleNodeIds.has(targetId)
        );
    });
}


// ========================================
// ОЧИЩЕННЯ ПІДСВІЧУВАННЯ
// ========================================

function clearHighlights() {
    if (!cy) return;

    cy.elements().removeClass([
        "ancestor",
        "parent",
        "current-character",

        "compare-first",
        "compare-second",

        "compare-first-ancestor",
        "compare-second-ancestor",

        "compare-common",
        "compare-parent",

        "compare-first-parent",
        "compare-second-parent",
        "compare-common-parent",

        "compare-selected-first",
        "compare-selected-second",

        "dimmed"
    ].join(" "));
}


// ========================================
// ПРИГЛУШЕННЯ ІНШИХ ГІЛОК
// ========================================

function dimOutsideLineage(lineageElements) {
    if (!cy) return;

    const visibleIds = new Set();

    lineageElements.forEach(element => {
        visibleIds.add(element.id());
    });

    cy.elements().forEach(element => {
        if (!visibleIds.has(element.id())) {
            element.addClass("dimmed");
        }
    });
}


// ========================================
// ПІДСВІЧУВАННЯ ПРЕДКІВ
// ========================================

function highlightAncestors(characterId) {
    const ancestors = getAncestors(characterId);
    const parents = new Set(getParentIds(characterId));

    ancestors.forEach(id => {
        const node = cy.getElementById(id);

        if (node.empty()) return;

        if (parents.has(id)) {
            node.addClass("parent");
        } else {
            node.addClass("ancestor");
        }
    });
}


// ========================================
// ПОКАЗ ІНФОРМАЦІЇ ПРО ПЕРСОНАЖА
// ========================================

function showCharacterById(characterId) {
    const character = getCharacter(characterId);

    if (!character) return;

    showCharacter(
        character,
        data,
        focusCharacter
    );
}


// ========================================
// НАБЛИЖЕННЯ ДО ПЕРСОНАЖА
// ========================================

function centerOnCharacter(characterId) {
    if (!cy || !characterId) return;

    const node = cy.getElementById(characterId);

    if (node.empty()) return;

    const mobile = window.innerWidth <= 768;

    cy.animate(
        {
            center: {
                eles: node
            },
            zoom: mobile ? 0.95 : 1.1
        },
        {
            duration: 450,
            easing: "ease-in-out-cubic"
        }
    );
}


// ========================================
// КНОПКА НАБЛИЖЕННЯ
// ========================================

export function zoomToSelected() {
    if (!cy || !selectedCharacterId) return;

    centerOnCharacter(selectedCharacterId);
}


// ========================================
// ПОШУК СПІЛЬНИХ ПРЕДКІВ
// ========================================

function getCommonAncestorIds(firstId, secondId) {
    const firstAncestors = getAncestors(firstId);
    const secondAncestors = getAncestors(secondId);

    return new Set(
        [...firstAncestors].filter(
            id => secondAncestors.has(id)
        )
    );
}


function highlightCommonAncestors(commonAncestors) {
    commonAncestors.forEach(id => {
        const node = cy.getElementById(id);

        if (node.empty()) return;

        node.removeClass([
            "compare-first",
            "compare-second",
            "compare-first-ancestor",
            "compare-second-ancestor",
            "ancestor",
            "parent",
            "dimmed"
        ].join(" "));

        node.addClass("compare-common");
    });
}


// ========================================
// ВИДІЛЕННЯ ДАЛЬНІХ ПРЕДКІВ
// ========================================

function highlightComparisonAncestors(
    firstId,
    secondId,
    commonAncestors
) {
    const firstAncestors = getAncestors(firstId);
    const secondAncestors = getAncestors(secondId);

    const firstParents = new Set(
        getParentIds(firstId)
    );

    const secondParents = new Set(
        getParentIds(secondId)
    );

    // Дальніші предки першого персонажа.
    firstAncestors.forEach(id => {
        if (
            id === firstId ||
            firstParents.has(id) ||
            commonAncestors.has(id)
        ) {
            return;
        }

        const node = cy.getElementById(id);

        if (node.empty()) return;

        node.removeClass([
            "compare-first",
            "compare-second",
            "compare-second-ancestor",
            "ancestor",
            "parent",
            "dimmed"
        ].join(" "));

        node.addClass("compare-first-ancestor");
    });


    // Дальніші предки другого персонажа.
    secondAncestors.forEach(id => {
        if (
            id === secondId ||
            secondParents.has(id) ||
            commonAncestors.has(id)
        ) {
            return;
        }

        const node = cy.getElementById(id);

        if (node.empty()) return;

        node.removeClass([
            "compare-first",
            "compare-second",
            "compare-first-ancestor",
            "ancestor",
            "parent",
            "dimmed"
        ].join(" "));

        node.addClass("compare-second-ancestor");
    });
}


// ========================================
// ВИДІЛЕННЯ БЕЗПОСЕРЕДНІХ БАТЬКІВ
// ========================================

function highlightComparisonParents(
    firstId,
    secondId,
    commonAncestors
) {
    const firstParents = new Set(
        getParentIds(firstId)
    );

    const secondParents = new Set(
        getParentIds(secondId)
    );

    const allParents = new Set([
        ...firstParents,
        ...secondParents
    ]);

    allParents.forEach(parentId => {
        const node = cy.getElementById(parentId);

        if (node.empty()) return;

        // Самі обрані персонажі зберігають власні кольори.
        if (
            parentId === firstId ||
            parentId === secondId
        ) {
            return;
        }

        node.removeClass([
            "ancestor",
            "parent",

            "compare-first",
            "compare-second",

            "compare-first-ancestor",
            "compare-second-ancestor",

            "compare-common",

            "compare-parent",

            "compare-first-parent",
            "compare-second-parent",
            "compare-common-parent",

            "dimmed"
        ].join(" "));

        // Спільний предок, який водночас є батьком,
        // отримує приглушений зелений колір.
        if (commonAncestors.has(parentId)) {
            node.addClass("compare-common-parent");
            return;
        }

        // Батьки першого персонажа.
        if (firstParents.has(parentId)) {
            node.addClass("compare-first-parent");
        }

        // Батьки другого персонажа.
        if (secondParents.has(parentId)) {
            node.addClass("compare-second-parent");
        }
    });
}


// ========================================
// ВИБРАНІ ПЕРСОНАЖІ
// ========================================

function highlightSelectedComparisonCharacters() {
    const firstNode = cy.getElementById(compareFirst);
    const secondNode = cy.getElementById(compareSecond);

    if (!firstNode.empty()) {
        firstNode.removeClass([
            "compare-first-ancestor",
            "compare-second-ancestor",
            "compare-common",
            "compare-first-parent",
            "compare-second-parent",
            "compare-common-parent",
            "dimmed"
        ].join(" "));

        firstNode.addClass("compare-selected-first");
        firstNode.select();
    }

    if (!secondNode.empty()) {
        secondNode.removeClass([
            "compare-first-ancestor",
            "compare-second-ancestor",
            "compare-common",
            "compare-first-parent",
            "compare-second-parent",
            "compare-common-parent",
            "dimmed"
        ].join(" "));

        secondNode.addClass("compare-selected-second");
        secondNode.select();
    }
}


// ========================================
// РЕЖИМ ПОРІВНЯННЯ
// ========================================

function renderComparison() {
    if (
        !cy ||
        !compareFirst ||
        !compareSecond
    ) {
        return;
    }

    clearHighlights();

    const firstLineage = getLineageElements(
        compareFirst
    );

    const secondLineage = getLineageElements(
        compareSecond
    );

    const combinedLineage = firstLineage.union(
        secondLineage
    );

    const visibleIds = new Set();

    combinedLineage.forEach(element => {
        visibleIds.add(element.id());
    });

    // Приглушуємо все поза двома родоводами.
    cy.elements().forEach(element => {
        if (!visibleIds.has(element.id())) {
            element.addClass("dimmed");
        }
    });

    // Позначаємо два родоводи.
    firstLineage.addClass("compare-first");
    secondLineage.addClass("compare-second");

    // Знаходимо спільних предків.
    const commonAncestors = getCommonAncestorIds(
        compareFirst,
        compareSecond
    );

    // Дальні предки отримують бліді кольори.
    highlightComparisonAncestors(
        compareFirst,
        compareSecond,
        commonAncestors
    );

    // Спільні предки отримують зелений колір.
    highlightCommonAncestors(commonAncestors);

    // Безпосередні батьки отримують власні кольори.
    // Спільні безпосередні батьки — темніший зелений.
    highlightComparisonParents(
        compareFirst,
        compareSecond,
        commonAncestors
    );

    // Самі вибрані персонажі мають найвищий пріоритет.
    highlightSelectedComparisonCharacters();

    // Показуємо інформацію про другого персонажа.
    showCharacterById(compareSecond);

    // Показуємо обидва родоводи.
    cy.animate(
        {
            fit: {
                eles: combinedLineage,
                padding: 70
            }
        },
        {
            duration: 450
        }
    );
}


// ========================================
// ВИБІР ПЕРСОНАЖІВ ДЛЯ ПОРІВНЯННЯ
// ========================================

function selectForComparison(characterId) {
    if (!cy) return;

    const node = cy.getElementById(characterId);

    if (node.empty()) return;

    selectedCharacterId = characterId;

    // ПЕРШИЙ ПЕРСОНАЖ
    if (!compareFirst) {
        compareFirst = characterId;
        compareSecond = null;

        clearHighlights();

        cy.nodes().unselect();

        const lineage = getLineageElements(characterId);

        lineage.addClass("compare-first");

        const ancestors = getAncestors(characterId);
        const parents = new Set(getParentIds(characterId));

        // Дальніші предки першого персонажа.
        ancestors.forEach(id => {
            if (parents.has(id)) return;

            const ancestorNode = cy.getElementById(id);

            if (ancestorNode.empty()) return;

            ancestorNode.removeClass([
                "compare-first",
                "compare-second",
                "dimmed"
            ].join(" "));

            ancestorNode.addClass(
                "compare-first-ancestor"
            );
        });

        // Безпосередні батьки першого персонажа.
        parents.forEach(parentId => {
            const parentNode = cy.getElementById(parentId);

            if (!parentNode.empty()) {
                parentNode.removeClass([
                    "compare-first",
                    "compare-second",
                    "compare-first-ancestor",
                    "compare-second-ancestor",
                    "compare-parent",
                    "compare-first-parent",
                    "dimmed"
                ].join(" "));

                parentNode.addClass("compare-first-parent");
            }
        });

        dimOutsideLineage(lineage);

        node.removeClass([
            "compare-first-ancestor",
            "compare-second-ancestor",
            "compare-first-parent",
            "compare-second-parent",
            "compare-common",
            "compare-common-parent"
        ].join(" "));

        node.addClass("compare-selected-first");

        node.select();

        showCharacterById(characterId);

        return;
    }

    // Не дозволяємо вибрати того самого персонажа двічі.
    if (characterId === compareFirst) {
        return;
    }

    // ДРУГИЙ ПЕРСОНАЖ
    compareSecond = characterId;

    renderComparison();
}


// ========================================
// УВІМКНЕННЯ / ВИМКНЕННЯ ПОРІВНЯННЯ
// ========================================

export function setCompareMode(enabled) {
    compareMode = enabled;

    compareFirst = null;
    compareSecond = null;

    selectedCharacterId = null;

    clearHighlights();

    if (cy) {
        cy.nodes().unselect();
    }
}


export function isCompareMode() {
    return compareMode;
}


// ========================================
// ВИБІР ПЕРСОНАЖА
// ========================================

export function focusCharacter(characterId) {
    if (!cy || !data) return;

    const node = cy.getElementById(characterId);

    if (node.empty()) return;

    // У режимі порівняння використовуємо окрему логіку.
    if (compareMode) {
        selectForComparison(characterId);
        return;
    }

    selectedCharacterId = characterId;

    clearHighlights();

    cy.nodes().unselect();

    node.select();

    node.addClass("current-character");

    // Підсвічуємо предків і безпосередніх батьків.
    highlightAncestors(characterId);

    // Залишаємо видимим тільки потрібний родовід.
    const lineage = getLineageElements(characterId);

    dimOutsideLineage(lineage);

    // Відкриваємо інформаційну панель.
    showCharacterById(characterId);
}


// ========================================
// ОЧИЩЕННЯ ВИБОРУ
// ========================================

export function clearSelection() {
    if (!cy) return;

    selectedCharacterId = null;

    compareFirst = null;
    compareSecond = null;

    clearHighlights();

    cy.nodes().unselect();

    const info = document.getElementById("info");

    if (info) {
        info.classList.add("info-closed");
        info.style.transform = "";
        info.style.transition = "";
    }

    const controls = document.getElementById("controls");

    if (
        controls &&
        window.innerWidth <= 768
    ) {
        controls.style.bottom = "20px";
    }
}
