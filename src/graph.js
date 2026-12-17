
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

    const relationship =
        getRelationship(character.relationship);

    if (!relationship) {
        return [];
    }

    return relationship.partners || [];
}


// ========================================
// ПОШУК ПРЕДКІВ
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
// ОТРИМАННЯ ВСЬОГО РОДОВОДУ
// ========================================

function getLineageElements(characterId) {
    const characterIds = new Set([
        characterId,
        ...getAncestors(characterId)
    ]);

    const relationshipIds = new Set();

    characterIds.forEach(id => {
        const character = getCharacter(id);

        if (
            character &&
            character.relationship
        ) {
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

    cy.elements().removeClass(
        "ancestor compare-first compare-second compare-common dimmed"
    );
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

    ancestors.forEach(id => {
        const node = cy.getElementById(id);

        if (!node.empty()) {
            node.addClass("ancestor");
        }
    });
}


// ========================================
// ПОКАЗ ІНФОРМАЦІЇ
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
// СПІЛЬНІ ПРЕДКИ
// ========================================

function highlightCommonAncestors(firstId, secondId) {
    const firstAncestors = getAncestors(firstId);
    const secondAncestors = getAncestors(secondId);

    const commonAncestors = [];

    firstAncestors.forEach(id => {
        if (secondAncestors.has(id)) {
            commonAncestors.push(id);
        }
    });

    commonAncestors.forEach(id => {
        const node = cy.getElementById(id);

        if (node.empty()) return;

        node.removeClass(
            "compare-first compare-second ancestor dimmed"
        );

        node.addClass("compare-common");
    });

    return commonAncestors;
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

    const firstLineage =
        getLineageElements(compareFirst);

    const secondLineage =
        getLineageElements(compareSecond);

    const visibleIds = new Set();

    firstLineage.forEach(element => {
        visibleIds.add(element.id());
    });

    secondLineage.forEach(element => {
        visibleIds.add(element.id());
    });

    // Приглушуємо все поза двома родоводами
    cy.elements().forEach(element => {
        if (!visibleIds.has(element.id())) {
            element.addClass("dimmed");
        }
    });

    // Підсвічуємо перший родовід
    firstLineage.addClass("compare-first");

    // Підсвічуємо другий родовід
    secondLineage.addClass("compare-second");

    // Підсвічуємо спільних предків
    highlightCommonAncestors(
        compareFirst,
        compareSecond
    );

    // Самі персонажі мають залишатися помітними
    const firstNode =
        cy.getElementById(compareFirst);

    const secondNode =
        cy.getElementById(compareSecond);

    if (!firstNode.empty()) {
        firstNode.removeClass("dimmed");
        firstNode.select();
    }

    if (!secondNode.empty()) {
        secondNode.removeClass("dimmed");
        secondNode.select();
    }

    // Показуємо інформацію про другого персонажа
    showCharacterById(compareSecond);

    // Показуємо обидва родоводи в межах екрана
    const combinedLineage =
        firstLineage.union(secondLineage);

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
// ВИБІР ДЛЯ ПОРІВНЯННЯ
// ========================================

function selectForComparison(characterId) {
    if (!cy) return;

    const node = cy.getElementById(characterId);

    if (node.empty()) return;

    selectedCharacterId = characterId;

    if (!compareFirst) {
        compareFirst = characterId;
        compareSecond = null;

        clearHighlights();

        cy.nodes().unselect();

        const lineage =
            getLineageElements(characterId);

        lineage.addClass("compare-first");

        dimOutsideLineage(lineage);

        node.select();

        showCharacterById(characterId);

        return;
    }

    if (characterId === compareFirst) {
        return;
    }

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

    // У режимі порівняння працює окрема логіка
    if (compareMode) {
        selectForComparison(characterId);
        return;
    }

    selectedCharacterId = characterId;

    clearHighlights();

    cy.nodes().unselect();

    node.select();

    // Підсвічуємо предків
    highlightAncestors(characterId);

    // Залишаємо видимим родовід
    const lineage =
        getLineageElements(characterId);

    dimOutsideLineage(lineage);

    // Відкриваємо інформаційну панель
    showCharacterById(characterId);

    // ВАЖЛИВО:
    // Автоматичного наближення тут немає.
    // Для наближення потрібно натиснути кнопку ◎.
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

    const controls =
        document.getElementById("controls");

    if (
        controls &&
        window.innerWidth <= 768
    ) {
        controls.style.bottom = "20px";
    }
}
