/* Demonstração interativa do tabuleiro. */
window.GwentPractice = function (app) {
    "use strict";
    const VAMPIRES = [460, 461, 462, 463, 464];
    const ARACHAS = [451, 452, 453];
    const MUSTER = { 450: ARACHAS };
    VAMPIRES.forEach(g => { MUSTER[g] = VAMPIRES; });
    ARACHAS.forEach(g => { MUSTER[g] = ARACHAS; });
    const SPECIAL = { 3: ["weather", "melee"], 4: ["weather", "ranged"], 5: ["weather", "siege"], 6: ["clear"], 1: ["horn"] };
    const ROWS = ["melee", "ranged", "siege"];
    const LIMIT = 10;
    const byId = id => document.getElementById(id);
    const cards = [463, 460, 461, 462, 464, 455, 437, 425, 7, 9, ...ARACHAS, 450, 3, 4, 5, 6, 1].map(g => {
        const card = app.card(g);
        return {
            g, power: card.p || 0, rows: ROWS.filter(row => (card.row || "").includes(row[0])),
            hero: (card.ab || []).includes("hero"), special: SPECIAL[g], image: app.image(card, "monsters")
        };
    });
    const t = (key, vars) => app.text(key, vars);
    const nameOf = card => app.cardName(card.g);
    const rowName = row => t(row + "T");
    const cap = text => text[0].toUpperCase() + text.slice(1);
    const rowEl = Object.fromEntries(ROWS.map(row => [row, byId("gwentRow" + cap(row))]));
    const effectEl = Object.fromEntries(ROWS.map(row => [row, byId("gwentEffects" + cap(row))]));

    const shuffle = list => {
        const out = list.slice();
        for (let i = out.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [out[i], out[j]] = [out[j], out[i]];
        }
        return out;
    };
    const initial = shuffle(cards).slice(0, LIMIT);
    let chosen, deck, field, weather, horns, selected;
    let message = ["practicePick"];

    function reset(list) {
        chosen = list.slice();
        deck = list.slice();
        field = { melee: [], ranged: [], siege: [] };
        weather = { melee: false, ranged: false, siege: false };
        horns = { melee: false, ranged: false, siege: false };
        selected = null;
    }
    // A mensagem guarda a chave, não o texto, para acompanhar a troca de idioma.
    const say = (...next) => { message = next; renderStatus(); };
    function renderStatus() {
        const [key, vars] = message;
        const values = Object.fromEntries(Object.entries(vars || {}).map(([k, v]) => [k, typeof v === "function" ? v() : v]));
        byId("gwentPracticeStatus").innerHTML = t(key, values);
    }

    function power(card, row) {
        if (card.hero) return card.power;
        return (weather[row] ? Math.min(1, card.power) : card.power) * (horns[row] ? 2 : 1);
    }
    const total = () => ROWS.reduce((sum, row) => sum + field[row].reduce((n, card) => n + power(card, row), 0), 0);

    function play(card, row) {
        if (!deck.includes(card)) return;
        if (card.special) {
            const [kind, target] = card.special;
            if (kind === "horn" && horns[row]) return say("practiceHornUsed");
            if (kind === "weather") weather[target] = true;
            if (kind === "clear") ROWS.forEach(r => { weather[r] = false; });
            if (kind === "horn") horns[row] = true;
            deck = deck.filter(other => other !== card);
            selected = null;
            render();
            const where = kind === "clear" ? null : target || row;
            return where
                ? say("practicePlaced", { card: () => nameOf(card), row: () => rowName(where), total: total() })
                : say("practiceCleared", { card: () => nameOf(card), total: total() });
        }
        if (!card.rows.includes(row)) return say("practiceWrongRow", { card: () => nameOf(card), row: () => rowName(row) });
        const group = MUSTER[card.g] || [];
        const called = deck.filter(other => other !== card && group.includes(other.g));
        deck = deck.filter(other => other !== card && !called.includes(other));
        field[row].push(card);
        called.forEach(other => field[other.rows.includes(row) ? row : other.rows[0]].push(other));
        selected = null;
        render();
        say(called.length ? "practiceMuster" : "practicePlaced", { card: () => nameOf(card), row: () => rowName(row), n: called.length, total: total() });
    }
    function takeBack(card) {
        ROWS.forEach(row => { field[row] = field[row].filter(other => other !== card); });
        deck.push(card);
        render();
        say("practiceReturned", { card: () => nameOf(card), total: total() });
    }

    function cardButton(card, played) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = played ? "gwent-board-card" : "gwent-card-choice";
        button.title = nameOf(card);
        button.setAttribute("aria-label", nameOf(card) + (card.special ? "" : " (" + card.power + ")"));
        const img = document.createElement("img");
        img.src = card.image;
        img.alt = "";
        img.draggable = false;
        button.append(img);
        button.draggable = true;
        button.addEventListener("dragstart", event => {
            event.dataTransfer.setData("text/plain", String(card.g));
            event.dataTransfer.effectAllowed = "move";
        });
        button.addEventListener("click", event => {
            event.stopPropagation(); // senão o clique também conta como jogada na fileira
            if (played) return takeBack(card);
            selected = selected === card ? null : card;
            renderTray();
            say(selected ? "practiceSelected" : "practicePick", { card: () => nameOf(card) });
        });
        if (!played) {
            button.classList.toggle("is-selected", selected === card);
            button.setAttribute("aria-pressed", String(selected === card));
        }
        return button;
    }
    function renderTray() {
        byId("gwentCardTray").replaceChildren(...deck.map(card => cardButton(card, false)));
        ["gwentDeckCount", "gwentBoardDeckCount", "gwentTrayCount"].forEach(id => { byId(id).textContent = deck.length; });
    }
    function renderBuilder() {
        const played = ROWS.flatMap(row => field[row]);
        byId("gwentBuilderTitle").textContent = t("practiceBuilder", { n: chosen.length, max: LIMIT });
        byId("gwentToggleSelection").textContent = t(chosen.length ? "deselectAll" : "practiceSelect10");
        byId("gwentDeckOptions").replaceChildren(...cards.map(card => {
            const label = document.createElement("label");
            label.className = "gwent-deck-option";
            const input = document.createElement("input");
            input.type = "checkbox";
            input.checked = chosen.includes(card);
            input.disabled = played.includes(card);
            input.addEventListener("change", () => {
                if (input.checked && chosen.length >= LIMIT) {
                    input.checked = false;
                    return say("practiceLimit", { max: LIMIT });
                }
                if (input.checked) {
                    chosen.push(card);
                    deck.push(card);
                } else {
                    chosen = chosen.filter(other => other !== card);
                    deck = deck.filter(other => other !== card);
                    if (selected === card) selected = null;
                }
                renderTray();
                byId("gwentBuilderTitle").textContent = t("practiceBuilder", { n: chosen.length, max: LIMIT });
                byId("gwentToggleSelection").textContent = t(chosen.length ? "deselectAll" : "practiceSelect10");
            });
            const span = document.createElement("span");
            span.textContent = nameOf(card) + (card.rows.length && !card.special ? " · " + card.rows.map(rowName).join(" / ") + " · " + card.power : "");
            label.append(input, span);
            return label;
        }));
    }
    function render() {
        ROWS.forEach(row => {
            rowEl[row].replaceChildren(...field[row].map(card => cardButton(card, true)));
            effectEl[row].replaceChildren(...[weather[row] && "❄ 1", horns[row] && "✦ ×2"].filter(Boolean).map(text => {
                const badge = document.createElement("span");
                badge.className = "gwent-effect-badge";
                badge.textContent = text;
                return badge;
            }));
        });
        byId("gwentScore").textContent = total();
        renderTray();
        renderBuilder();
    }

    ROWS.forEach(row => {
        const drop = rowEl[row].closest(".gwent-drop-row");
        drop.addEventListener("dragover", event => { event.preventDefault(); drop.classList.add("is-over"); });
        drop.addEventListener("dragleave", () => drop.classList.remove("is-over"));
        drop.addEventListener("drop", event => {
            event.preventDefault();
            drop.classList.remove("is-over");
            const card = cards.find(other => String(other.g) === event.dataTransfer.getData("text/plain"));
            if (!card) return;
            const source = ROWS.find(r => field[r].includes(card));
            if (!source) return play(card, row);
            if (source === row) return;
            if (!card.rows.includes(row)) return say("practiceWrongRow", { card: () => nameOf(card), row: () => rowName(row) });
            field[source] = field[source].filter(other => other !== card);
            field[row].push(card);
            render();
            say("practicePlaced", { card: () => nameOf(card), row: () => rowName(row), total: total() });
        });
        drop.addEventListener("click", () => { if (selected) play(selected, row); });
        drop.addEventListener("keydown", event => {
            if (event.target === drop && (event.key === "Enter" || event.key === " ") && selected) {
                event.preventDefault();
                play(selected, row);
            }
        });
    });
    byId("gwentToggleSelection").addEventListener("click", () => { reset(chosen.length ? [] : cards.slice(0, LIMIT)); render(); say("practicePick"); });
    byId("gwentReset").addEventListener("click", () => { reset(initial); render(); say("practicePick"); });

    // Em telas pequenas ou de toque, as cartas saem de cima do tabuleiro e a montagem do baralho começa recolhida.
    const compact = window.matchMedia("(max-width:1024px), (pointer:coarse)");
    const root = byId("gwentPractice");
    const part = name => root.querySelector(name);
    const [fieldEl, stage, status, tray, deckEl, actions, builder, help] = [".gwent-practice-field", ".gwent-board-stage", ".gwent-practice-status", ".gwent-available-cards", ".gwent-practice-deck", ".gwent-practice-actions", ".gwent-deck-builder", ".gwent-practice-help"].map(part);
    const toggle = byId("gwentBuilderToggle");
    const labelToggle = () => {
        const collapsed = builder.classList.contains("is-collapsed");
        toggle.textContent = t(collapsed ? "showCards" : "hideCards");
        toggle.setAttribute("aria-expanded", String(!collapsed));
    };
    function place() {
        tray.classList.toggle("mobile-card-tray", compact.matches);
        if (compact.matches) fieldEl.append(stage, status, tray, actions, builder, help);
        else {
            stage.append(tray);
            deckEl.append(actions, builder, help);
        }
        builder.classList.toggle("is-collapsed", compact.matches);
        labelToggle();
    }
    toggle.addEventListener("click", () => { builder.classList.toggle("is-collapsed"); labelToggle(); });
    compact.addEventListener("change", place);

    reset(initial);
    place();
    return { refresh() { render(); renderStatus(); labelToggle(); } };
};
