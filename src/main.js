
import "./style.css";

import cytoscape from "cytoscape";
import dagre from "cytoscape-dagre";

import {
    TYPES,
    GROUPS
} from "./config.js";

import {
    setGraph,
    focusCharacter,
    setCompareMode,
    clearSelection,
    zoomToSelected
} from "./graph.js";

cytoscape.use(dagre);


// ========================================
// ЗАПУСК ЗАСТОСУНКУ
// ========================================

async function start() {
    const response = await fetch(
        `${import.meta.env.BASE_URL}mythology.json`
    );

    if (!response.ok) {
        throw new Error(
            `Не вдалося завантажити mythology.json: ${response.status}`
        );
    }

    const data = await response.json();

    const isMobile = window.innerWidth <= 768;


    // ========================================
    // ВУЗЛИ ПЕРСОНАЖІВ
    // ========================================

    const characterNodes = data.characters.map(character => ({
        data: {
            id: character.id,
            label: character.name,
            type: character.type,
            group: character.group,
            power: character.power,
            kind: "character"
        }
    }));


    // ========================================
    // ВУЗЛИ СТОСУНКІВ
    // ========================================

    const relationshipNodes = data.relationships.map(
        relationship => ({
            data: {
                id: `relationship-${relationship.id}`,
                kind: "relationship"
            },
            classes: "relationship-node"
        })
    );


    // ========================================
    // РЕБРА
    // ========================================

    const edges = [];

    data.relationships.forEach(relationship => {
        const relationshipNodeId =
            `relationship-${relationship.id}`;

        relationship.partners.forEach(partnerId => {
            edges.push({
                data: {
                    id: `${partnerId}-${relationshipNodeId}`,
                    source: partnerId,
                    target: relationshipNodeId
                },
                classes: "relationship-edge"
            });
        });

        data.characters
            .filter(character =>
                character.relationship === relationship.id
            )
            .forEach(child => {
                edges.push({
                    data: {
                        id: `${relationshipNodeId}-${child.id}`,
                        source: relationshipNodeId,
                        target: child.id
                    },
                    classes: "child-edge"
                });
            });
    });


    // ========================================
    // КОЛЬОРИ ЗА ТИПАМИ ТА ГРУПАМИ
    // ========================================

    const nodeStyles = [];

    Object.entries(TYPES).forEach(([type]) => {
        Object.entries(GROUPS).forEach(([group, color]) => {
            nodeStyles.push({
                selector:
                    `node[type="${type}"]` +
                    `[group="${group}"]`,

                style: {
                    "background-color": color
                }
            });
        });
    });


    // ========================================
    // АДАПТИВНІ ПАРАМЕТРИ
    // ========================================

    const characterWidth = isMobile ? 210 : 170;
    const characterHeight = isMobile ? 90 : 75;
    const characterFontSize = isMobile ? 20 : 18;
    const characterTextWidth = isMobile ? 190 : 145;

    const nodeSep = isMobile ? 40 : 100;
    const rankSep = isMobile ? 100 : 190;
    const edgeSep = isMobile ? 20 : 40;
    const graphPadding = isMobile ? 20 : 80;


    // ========================================
    // СТВОРЕННЯ ГРАФА
    // ========================================

    const cy = cytoscape({
        container: document.getElementById("cy"),

        elements: [
            ...characterNodes,
            ...relationshipNodes,
            ...edges
        ],

        style: [
            {
                selector: 'node[kind="character"]',

                style: {
                    label: "data(label)",
                    shape: "round-rectangle",

                    width: characterWidth,
                    height: characterHeight,

                    "background-color": "#F3EBDD",

                    "border-width": 2,
                    "border-color": "#B89B5E",

                    color: "#2B2B2B",

                    "font-size": characterFontSize,
                    "font-weight": "bold",

                    "text-valign": "center",
                    "text-halign": "center",

                    "text-wrap": "wrap",
                    "text-max-width": characterTextWidth,

                    "overlay-opacity": 0
                }
            },

            ...nodeStyles,


            // ========================================
            // ВУЗЛИ СТОСУНКІВ
            // ========================================

            {
                selector: ".relationship-node",

                style: {
                    label: "",
                    shape: "ellipse",

                    width: 10,
                    height: 10,

                    "background-color": "#B89B5E",

                    "border-width": 1,
                    "border-color": "#8C6A2F",

                    opacity: 0.95
                }
            },


            // ========================================
            // ВИБРАНИЙ ПЕРСОНАЖ
            // ЗВИЧАЙНИЙ РЕЖИМ
            // ========================================

            {
                selector: "node.current-character",

                style: {
                    "background-color": "#E8BD63",
                    "border-color": "#795016",
                    "border-width": 5,

                    width: isMobile ? 225 : 185,
                    height: isMobile ? 100 : 85,

                    "font-size": isMobile ? 22 : 20,

                    "shadow-blur": 22,
                    "shadow-color": "#8C6A2F",
                    "shadow-opacity": 0.45,
                    "shadow-offset-x": 0,
                    "shadow-offset-y": 3,

                    "z-index": 999,
                    opacity: 1
                }
            },


            // ========================================
            // БЕЗПОСЕРЕДНІ БАТЬКИ
            // ЗВИЧАЙНИЙ РЕЖИМ
            // ========================================

            {
                selector: "node.parent",

                style: {
                    "background-color": "#D8B477",
                    "border-color": "#80551F",
                    "border-width": 4,

                    opacity: 1,
                    "z-index": 100
                }
            },


            // ========================================
            // ДАЛЬНІШІ ПРЕДКИ
            // ЗВИЧАЙНИЙ РЕЖИМ
            // ========================================

            {
                selector: "node.ancestor",

                style: {
                    "background-color": "#F8EDCF",
                    "border-color": "#D8C18D",
                    "border-width": 3,

                    color: "#51452F",

                    opacity: 1
                }
            },


            // ========================================
            // ВИБРАНИЙ ВУЗОЛ
            // ========================================

            {
                selector: 'node[kind="character"]:selected',

                style: {
                    "border-width": 5,
                    "border-color": "#795016",
                    "overlay-opacity": 0
                }
            },


            // ========================================
            // ЗВИЧАЙНІ РЕБРА
            // ========================================

            {
                selector: "edge",

                style: {
                    width: 2,
                    "line-color": "#A69A86",

                    "curve-style": "taxi",
                    "taxi-direction": "downward",
                    "taxi-turn": "50%",

                    "target-arrow-shape": "none",

                    opacity: 0.75
                }
            },


            // ========================================
            // РЕБРА СТОСУНКІВ
            // ========================================

            {
                selector: ".relationship-edge",

                style: {
                    width: 3,
                    "line-color": "#B18A48",

                    "curve-style": "taxi",
                    "taxi-direction": "downward",
                    "taxi-turn": "50%",

                    "line-style": "solid",

                    opacity: 0.85
                }
            },


            // ========================================
            // РЕБРА ДІТЕЙ
            // ========================================

            {
                selector: ".child-edge",

                style: {
                    width: 2,
                    "line-color": "#9C8D78",

                    "curve-style": "taxi",
                    "taxi-direction": "downward",
                    "taxi-turn": "50%",

                    "line-style": "solid",

                    opacity: 0.75
                }
            },


            // ========================================
            // РЕБРА ПРЕДКІВ
            // ========================================

            {
                selector: "edge.ancestor",

                style: {
                    "line-color": "#C29A51",
                    width: 3,
                    opacity: 1
                }
            },


            // ========================================
            // ПРИГЛУШЕНІ ЕЛЕМЕНТИ
            // ========================================

            {
                selector: ".dimmed",

                style: {
                    opacity: 0.38
                }
            },


            // ========================================
            // ПЕРШИЙ РОДОВІД
            // ========================================

            {
                selector: "node.compare-first",

                style: {
                    "background-color": "#FFE39A",
                    "border-color": "#C28A00",
                    "border-width": 4,

                    opacity: 1
                }
            },


            // ========================================
            // ДРУГИЙ РОДОВІД
            // ========================================

            {
                selector: "node.compare-second",

                style: {
                    "background-color": "#BFD9FF",
                    "border-color": "#4F8BFF",
                    "border-width": 4,

                    opacity: 1
                }
            },


            // ========================================
            // ДАЛЬНІШІ ПРЕДКИ ПЕРШОГО ПЕРСОНАЖА
            // ========================================

            {
                selector: "node.compare-first-ancestor",

                style: {
                    "background-color": "#F8EDCF",
                    "border-color": "#D8C18D",
                    "border-width": 3,

                    color: "#51452F",

                    opacity: 1
                }
            },


            // ========================================
            // ДАЛЬНІШІ ПРЕДКИ ДРУГОГО ПЕРСОНАЖА
            // ========================================

            {
                selector: "node.compare-second-ancestor",

                style: {
                    "background-color": "#E2ECFA",
                    "border-color": "#A9C2E5",
                    "border-width": 3,

                    color: "#34465F",

                    opacity: 1
                }
            },


            // ========================================
            // СПІЛЬНІ ПРЕДКИ
            // ========================================

            {
                selector: "node.compare-common",

                style: {
                    "background-color": "#D6E8D5",
                    "border-color": "#66866A",
                    "border-width": 4,

                    color: "#263B2A",

                    opacity: 1
                }
            },


            // ========================================
            // БЕЗПОСЕРЕДНІ БАТЬКИ ПЕРШОГО
            // ========================================

            {
                selector: "node.compare-first-parent",

                style: {
                    "background-color": "#D8B477",
                    "border-color": "#80551F",
                    "border-width": 5,

                    opacity: 1,
                    "z-index": 100
                }
            },


            // ========================================
            // БЕЗПОСЕРЕДНІ БАТЬКИ ДРУГОГО
            // ========================================

            {
                selector: "node.compare-second-parent",

                style: {
                    "background-color": "#8FB8ED",
                    "border-color": "#3F70AD",
                    "border-width": 5,

                    opacity: 1,
                    "z-index": 100
                }
            },


            // ========================================
            // СПІЛЬНІ БЕЗПОСЕРЕДНІ БАТЬКИ
            // ========================================

            {
                selector: "node.compare-common-parent",

                style: {
                    "background-color": "#8EAD91",
                    "border-color": "#66866A",
                    "border-width": 5,

                    color: "#263B2A",

                    opacity: 1,
                    "z-index": 110
                }
            },


            // ========================================
            // ВИБРАНИЙ ПЕРШИЙ ПЕРСОНАЖ
            // ПРІОРИТЕТ НАД КОЛЬОРАМИ ПРЕДКІВ
            // ========================================

            {
                selector: "node.compare-selected-first",

                style: {
                    "background-color": "#FFE39A",
                    "border-color": "#C28A00",
                    "border-width": 5,

                    color: "#2B2B2B",

                    opacity: 1,
                    "z-index": 999
                }
            },


            // ========================================
            // ВИБРАНИЙ ДРУГИЙ ПЕРСОНАЖ
            // ========================================

            {
                selector: "node.compare-selected-second",

                style: {
                    "background-color": "#BFD9FF",
                    "border-color": "#4F8BFF",
                    "border-width": 5,

                    color: "#2B2B2B",

                    opacity: 1,
                    "z-index": 999
                }
            },


            // ========================================
            // РЕБРА ПЕРШОГО РОДОВОДУ
            // ========================================

            {
                selector: "edge.compare-first",

                style: {
                    "line-color": "#C28A00",
                    width: 4,
                    opacity: 1
                }
            },


            // ========================================
            // РЕБРА ДРУГОГО РОДОВОДУ
            // ========================================

            {
                selector: "edge.compare-second",

                style: {
                    "line-color": "#4F8BFF",
                    width: 4,
                    opacity: 1
                }
            },


            // ========================================
            // РЕБРА СПІЛЬНИХ ПРЕДКІВ
            // ========================================

            {
                selector: "edge.compare-common",

                style: {
                    "line-color": "#8EAD91",
                    width: 4,
                    opacity: 1
                }
            }
        ],


        // ========================================
        // РОЗТАШУВАННЯ ГРАФА
        // ========================================

        layout: {
            name: "dagre",

            rankDir: "TB",

            nodeSep,
            rankSep,
            edgeSep,

            ranker: "network-simplex",

            animate: false,
            fit: true,

            padding: graphPadding
        },

        minZoom: 0.08,
        maxZoom: 3
    });


    // ========================================
    // ПОЧАТКОВЕ НАБЛИЖЕННЯ НА ТЕЛЕФОНІ
    // ========================================

    if (isMobile) {
        requestAnimationFrame(() => {
            cy.zoom(cy.zoom() * 1.35);
            cy.center();
        });
    }


    // ========================================
    // ЗАБОРОНА ПЕРЕТЯГУВАННЯ ВУЗЛІВ
    // ========================================

    cy.nodes().ungrabify();


    // ========================================
    // ПЕРЕДАЧА ГРАФА В graph.js
    // ========================================

    setGraph(cy, data);


    // ========================================
    // ВИБІР ПЕРСОНАЖА
    // ========================================

    cy.on(
        "tap",
        'node[kind="character"]',
        event => {
            focusCharacter(event.target.id());
        }
    );


    // ========================================
    // НАТИСКАННЯ НА ПОРОЖНЄ МІСЦЕ
    // ========================================

    cy.on("tap", event => {
        if (event.target !== cy) return;

        clearSelection();
    });


    // ========================================
    // ПОШУК ПЕРСОНАЖІВ
    // ========================================

    const searchInput = document.getElementById(
        "searchInput"
    );

    const searchResults = document.getElementById(
        "searchResults"
    );

    if (searchInput && searchResults) {
        searchInput.addEventListener("input", () => {
            const query = searchInput.value
                .trim()
                .toLowerCase();

            searchResults.innerHTML = "";

            if (!query) return;

            const matches = data.characters.filter(
                character =>
                    character.name.toLowerCase().includes(query)
            );

            if (matches.length === 0) {
                const message = document.createElement("div");

                message.className = "no-results";
                message.textContent = "Нічого не знайдено";

                searchResults.appendChild(message);

                return;
            }

            matches.forEach(character => {
                const button = document.createElement("button");

                button.type = "button";
                button.className = "search-result";
                button.textContent = character.name;

                button.addEventListener("click", () => {
                    focusCharacter(character.id);

                    searchInput.value = "";
                    searchResults.innerHTML = "";
                });

                searchResults.appendChild(button);
            });
        });
    }


    // ========================================
    // КНОПКИ КЕРУВАННЯ
    // ========================================

    const zoomInButton = document.getElementById(
        "zoomInButton"
    );

    const zoomOutButton = document.getElementById(
        "zoomOutButton"
    );

    const fitButton = document.getElementById(
        "fitButton"
    );

    const focusButton = document.getElementById(
        "focusButton"
    );

    const compareButton = document.getElementById(
        "compareButton"
    );


    if (zoomInButton) {
        zoomInButton.addEventListener("click", () => {
            cy.zoom({
                level: cy.zoom() * 1.2,

                renderedPosition: {
                    x: cy.width() / 2,
                    y: cy.height() / 2
                }
            });
        });
    }


    if (zoomOutButton) {
        zoomOutButton.addEventListener("click", () => {
            cy.zoom({
                level: cy.zoom() / 1.2,

                renderedPosition: {
                    x: cy.width() / 2,
                    y: cy.height() / 2
                }
            });
        });
    }


    if (fitButton) {
        fitButton.addEventListener("click", () => {
            cy.fit(
                cy.elements(),
                isMobile ? 20 : 80
            );

            if (isMobile) {
                cy.zoom(cy.zoom() * 1.35);
                cy.center();
            }
        });
    }


    if (focusButton) {
        focusButton.addEventListener("click", () => {
            zoomToSelected();
        });
    }


    // ========================================
    // РЕЖИМ ПОРІВНЯННЯ
    // ========================================

    if (compareButton) {
        compareButton.addEventListener("click", () => {
            const active =
                !compareButton.classList.contains(
                    "compare-active"
                );

            compareButton.classList.toggle(
                "compare-active",
                active
            );

            setCompareMode(active);

            if (!active) {
                clearSelection();
            }
        });
    }


    // ========================================
    // ПОЗИЦІЯ КНОПОК ВІДНОСНО ПАНЕЛІ
    // ========================================

    const info = document.getElementById("info");
    const controls = document.getElementById("controls");

    function updateControlsPosition() {
        if (
            !info ||
            !controls ||
            window.innerWidth > 768
        ) {
            return;
        }

        if (info.classList.contains("info-closed")) {
            controls.style.bottom = "20px";
            return;
        }

        const panelHeight =
            info.getBoundingClientRect().height;

        controls.style.bottom =
            `${panelHeight + 14}px`;
    }

    requestAnimationFrame(updateControlsPosition);

    window.addEventListener(
        "resize",
        updateControlsPosition
    );

    if (info && controls) {
        const observer = new MutationObserver(() => {
            updateControlsPosition();
        });

        observer.observe(info, {
            attributes: true,
            childList: true,
            subtree: true
        });
    }
}


// ========================================
// ОБРОБКА ПОМИЛОК ЗАПУСКУ
// ========================================

start().catch(error => {
    console.error(
        "Помилка запуску:",
        error
    );
});
