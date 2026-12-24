(function () {
    "use strict";
    const LANGUAGES = [
        ["pt", "Português (Brasil)", "pt-BR"], ["en", "English", "en"], ["es", "Español", "es"], ["fr", "Français", "fr"],
        ["de", "Deutsch", "de"], ["it", "Italiano", "it"], ["pl", "Polski", "pl"], ["ru", "Русский", "ru"]
    ];
    const FACTIONS = ["north", "nilfgaard", "scoiatael", "monsters", "skellige", "neutral"];
    const PAGES = { home: "", collection: "minha-colecao", index: "indice", guides: "guias" };
    const STORE = "witcher-gwent-checklist-v2";
    const OLD_STORE = "witcher-gwent-checklist-v1";
    const CARDS = window.GWENT_CARDS;
    const byIndex = new Map(CARDS.map(card => [card.g, card]));
    const $ = id => document.getElementById(id);
    const root = new URL("./", document.baseURI).href;

    const storage = {
        get(key) { try { return localStorage.getItem(key); } catch { return null; } },
        set(key, value) { try { localStorage.setItem(key, value); } catch { /* navegação privada: só não guarda */ } },
        json(key) { try { return JSON.parse(this.get(key)); } catch { return null; } }
    };
    const escapeHtml = value => String(value).replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");
    function element(tag, className, html) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (html !== undefined) node.innerHTML = html;
        return node;
    }

    /* ---------- Idioma ---------- */
    let lang = "pt";
    const loading = {};
    const script = src => loading[src] || (loading[src] = new Promise((done, fail) => {
        const tag = document.createElement("script");
        tag.src = root + src;
        tag.onload = done;
        tag.onerror = () => { delete loading[src]; tag.remove(); fail(new Error(src)); };
        document.head.append(tag);
    }));
    const loadLanguage = code => Promise.all([script("js/lang/" + code + ".js"), script("js/names/" + code + ".js")]);
    const names = () => window.GWENT_NAMES[lang];
    const cardName = g => names().cards[g];
    /** Texto do site; {x} vira variável, nome oficial do jogo (js/names) ou, com {c109}, o nome da carta 109. */
    function text(key, vars) { return fill(window.GWENT_TEXT[lang][key] ?? key, vars); }
    function fill(value, vars) {
        return value.replace(/\{(\w+)\}/g, (whole, key) => {
            if (vars && key in vars) return vars[key];
            if (/^c\d+$/.test(key)) return cardName(key.slice(1)) ?? whole;
            return names().s[key] ?? (key in window.GWENT_TEXT[lang] ? text(key) : whole);
        });
    }
    const named = key => (key ? fill("{" + key + "}") : "");
    const factionName = f => (f === "neutral" ? text("neutral") : named(f === "skellige" ? "skelligeF" : f));

    function detectLanguage() {
        const known = code => LANGUAGES.some(([id]) => id === code);
        const wanted = [new URLSearchParams(location.search).get("lang"), storage.get("witcher-gwent-language"), ...(navigator.languages || [])];
        return wanted.map(code => (code || "").slice(0, 2).toLowerCase()).find(known) || "en";
    }
    async function setLanguage(code, remember) {
        try {
            await loadLanguage(code);
        } catch {
            return;
        }
        lang = code;
        if (remember) storage.set("witcher-gwent-language", code);
        document.documentElement.lang = LANGUAGES.find(([id]) => id === code)[2];
        for (const node of document.querySelectorAll("[data-t]")) node.innerHTML = text(node.dataset.t);
        for (const node of document.querySelectorAll("[data-t-aria]")) node.setAttribute("aria-label", text(node.dataset.tAria));
        for (const node of document.querySelectorAll("[data-t-placeholder]")) node.placeholder = text(node.dataset.tPlaceholder);
        for (const node of document.querySelectorAll("[data-t-alt]")) node.alt = text(node.dataset.tAlt);
        $("siteNav").dataset.menuTitle = text("menu");
        $("languageTrigger").textContent = code.toUpperCase() + " ▾";
        for (const button of $("languageMenu").children) button.setAttribute("aria-current", String(button.lang === code));
        renderStatic();
        renderCollection();
        renderSaveState();
        renderGuideTabs();
        showGuide(guideTab);
        if (practice) practice.refresh();
        setTitle();
    }

    /* ---------- Coleção ---------- */
    let owned = {};
    let recent = [];
    let undo = null;

    function loadCollection() {
        const saved = storage.json(STORE);
        if (saved && saved.owned) {
            owned = saved.owned;
            recent = saved.recent || [];
            return;
        }
        // Checklist da versão anterior do site: continua guardado, só é convertido para os IDs do jogo.
        const old = storage.json(OLD_STORE) || {};
        for (const card of CARDS) if (card.old.some(id => old[id])) owned[card.g] = 1;
        const oldRecent = storage.json(OLD_STORE + "-recent-cards");
        if (Array.isArray(oldRecent)) recent = [...new Set(oldRecent.map(id => CARDS.find(card => card.old.includes(id))).filter(Boolean).map(card => card.g))];
        if (Object.keys(owned).length) persist();
    }
    const persist = () => storage.set(STORE, JSON.stringify({ owned, recent }));
    function setOwned(next, newest) {
        const added = Object.keys(next).filter(g => !owned[g]).map(Number);
        const removed = Object.keys(owned).filter(g => !next[g]).map(Number);
        owned = next;
        recent = [...(newest || added), ...recent].filter((g, i, all) => owned[g] && all.indexOf(g) === i).slice(0, 12);
        persist();
        renderFans();
        return { added, removed };
    }
    /** Troca a coleção inteira e oferece desfazer. */
    function replaceOwned(next, message) {
        const before = { owned, recent };
        const change = setOwned(next);
        renderCollection();
        if (change.added.length || change.removed.length) {
            undo = before;
            toast(message(change), true);
        }
        return change;
    }
    const cleanOwned = source => Object.fromEntries(Object.entries(source || {})
        .map(([g, n]) => [g, Math.floor(Number(n))]).filter(([g, n]) => byIndex.has(Number(g)) && n > 0));

    const NO_ART = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 300"><rect width="200" height="300" rx="10" fill="#2a2118"/><rect x="8" y="8" width="184" height="284" rx="7" fill="none" stroke="#c5a66a" stroke-width="2"/><text x="100" y="172" text-anchor="middle" font-family="Georgia,serif" font-size="70" fill="#c5a66a">G</text></svg>');
    function image(card, look) {
        if (card.noart) return NO_ART;
        let file = String(card.art || card.g);
        if (card.looks) file += "-" + (card.looks.includes(look) ? look : card.looks.includes("nilfgaard") ? "nilfgaard" : card.looks[0]);
        return root + "img/cards/" + file + ".webp";
    }
    function sourceText([kind, a, b, c]) {
        if (kind === "random") return text("wRandom");
        if (kind === "shop") return text("wShop", { who: named(b), where: named(a) });
        const quest = named(a);
        const place = [named(c), named(b)].filter(Boolean).join(" — ");
        return quest ? text("wQuest", { quest }) + (place ? " · " + place : "") : place;
    }
    const SPECIAL = { 20: "wCow", 28: "wRoach", 368: "wSchirru" };
    const sources = card => (SPECIAL[card.g] ? [text(SPECIAL[card.g])] : (card.w || []).map(sourceText));

    const plain = value => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase();
    function matchesFilters(card) {
        const status = $("filter").value;
        const group = $("groupFilter").value;
        const faction = $("faction").value;
        if (status !== "all" && (status === "collected") !== Boolean(owned[card.g])) return false;
        if (group === "starting" && (!card.start || (faction === "all" && card.set === "baw"))) return false;
        if (group === "collection" && card.set !== "base") return false;
        if (group === "ach" && !card.ach) return false;
        if (group === "missable" && !card.miss) return false;
        if (group === "heartsstone" && card.set !== "hos") return false;
        if (group === "bloodwine" && card.set !== "baw") return false;
        if (faction === "leaders" && !card.lead) return false;
        // As neutras servem para qualquer baralho e aparecem com a moldura da facção escolhida.
        if (FACTIONS.includes(faction) && card.f !== faction && !(card.looks && card.looks.includes(faction))) return false;
        const query = plain($("search").value.trim());
        return !query || plain(cardName(card.g) + " " + sources(card).join(" ")).includes(query);
    }
    let visible = [];
    const LOCK = '<svg viewBox="0 0 64 64" focusable="false"><path d="M18 27v-8C18 9.6 24.3 3 32 3s14 6.6 14 16v8h4.5c2.5 0 4.5 2 4.5 4.5v24c0 2.5-2 4.5-4.5 4.5h-37c-2.5 0-4.5-2-4.5-4.5v-24c0-2.5 2-4.5 4.5-4.5H18zm7 0h14v-8c0-4.5-3.1-8-7-8s-7 3.5-7 8v8zm7 11a5.5 5.5 0 0 0-3 10.1V52h6v-3.9A5.5 5.5 0 0 0 32 38z"/></svg>';

    function cardTile(card) {
        const tile = element("article", "card");
        const button = element("button", "card-hit", '<span class="checkmark" aria-hidden="true">✓</span><span class="card-art"><img alt="" loading="lazy" width="300" height="450"><span class="card-lock" aria-hidden="true">' + LOCK + '</span></span><span class="card-name"></span><span class="card-status"></span>');
        button.type = "button";
        const img = button.querySelector("img");
        img.src = image(card, $("faction").value);
        button.querySelector(".card-name").textContent = cardName(card.g);
        const list = sources(card);
        const where = element("p", "card-where");
        where.textContent = list.slice(0, 2).join("\n") + (list.length > 2 ? "\n+" + (list.length - 2) : "");
        where.title = list.join("\n");
        if (card.miss) where.prepend(element("strong", "card-miss", text("missableTag")));
        const paint = () => {
            const copies = owned[card.g] || 0;
            tile.classList.toggle("collected", copies > 0);
            button.setAttribute("aria-pressed", String(copies > 0));
            button.querySelector(".card-status").textContent = copies ? text("obtained") + (copies > 1 ? " ×" + copies : "") : text("missing");
            where.hidden = copies > 0 || !list.length;
        };
        button.addEventListener("click", () => {
            const next = { ...owned };
            if (next[card.g]) delete next[card.g];
            else next[card.g] = 1;
            setOwned(next, next[card.g] ? [card.g] : []);
            paint();
            renderProgress();
        });
        paint();
        tile.append(button, where);
        return tile;
    }
    function renderCollection() {
        const faction = $("faction").value;
        visible = CARDS.filter(matchesFilters);
        if (FACTIONS.includes(faction) && faction !== "neutral") visible.sort((a, b) => (a.f === "neutral") - (b.f === "neutral"));
        $("cardGrid").replaceChildren(...(visible.length ? visible.map(cardTile) : [element("p", "empty", text("empty"))]));
        renderProgress();
    }
    function renderProgress() {
        const count = list => list.filter(card => owned[card.g]).length;
        const total = count(CARDS);
        const percent = Math.floor(total / CARDS.length * 100);
        $("progressCount").textContent = total + " / " + CARDS.length;
        $("progressPercent").textContent = percent + "%";
        $("progressFill").style.width = percent + "%";
        $("progressTrack").setAttribute("aria-valuenow", percent);
        const needed = CARDS.filter(card => card.ach);
        const have = count(needed);
        $("achievement").innerHTML = text(have === needed.length ? "achDone" : "achProgress", { n: have, total: needed.length });
        $("factionStrip").replaceChildren(...FACTIONS.map(f => {
            const list = CARDS.filter(card => card.f === f);
            const button = element("button", "", "<span>" + factionName(f) + "</span><strong>" + count(list) + " / " + list.length + "</strong>");
            button.type = "button";
            button.setAttribute("aria-pressed", String($("faction").value === f));
            button.addEventListener("click", () => { $("faction").value = $("faction").value === f ? "all" : f; renderCollection(); });
            return button;
        }));
        const toggle = $("toggleAllButton");
        toggle.disabled = !visible.length;
        toggle.textContent = text(visible.length && visible.every(card => owned[card.g]) ? "deselectAll" : "selectAll");
    }
    function renderFans() {
        const list = recent.slice(0, 12);
        [["recentFanLeft", list.slice(0, 6)], ["recentFanRight", list.slice(6)]].forEach(([id, cards]) => {
            $(id).replaceChildren(...cards.map((g, i) => {
                const img = element("img", "recent-fan-card");
                const offset = i - (cards.length - 1) / 2;
                img.src = image(byIndex.get(g));
                img.alt = "";
                img.style.transform = "translateX(calc(-50% + " + offset * 42 + "px)) rotate(" + offset * 8 + "deg) translateY(" + Math.abs(offset) * 3 + "px)";
                img.style.zIndex = String(i + 1);
                return img;
            }));
        });
    }

    let toastTimer;
    function toast(message, canUndo) {
        const box = $("toast");
        box.replaceChildren(element("span", "", message));
        if (canUndo) {
            const button = element("button", "", text("undo"));
            button.type = "button";
            button.addEventListener("click", () => {
                ({ owned, recent } = undo);
                persist();
                renderFans();
                renderCollection();
                box.hidden = true;
            });
            box.append(button);
        }
        box.hidden = false;
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => { box.hidden = true; }, canUndo ? 15000 : 6000);
    }

    /* ---------- Save do jogo ---------- */
    const canWatch = typeof window.showDirectoryPicker === "function";
    let folder = null;
    let pinned = "";
    let files = [];
    let applied = "";
    let busy = false;
    let timer = 0;
    let state = null; // o que o painel mostra; guarda dados, não texto, para acompanhar a troca de idioma

    const database = mode => new Promise((done, fail) => {
        const open = indexedDB.open("witcher-gwent", 1);
        open.onupgradeneeded = () => open.result.createObjectStore("handles");
        open.onerror = () => fail(open.error);
        open.onsuccess = () => done(open.result.transaction("handles", mode).objectStore("handles"));
    });
    const request = req => new Promise((done, fail) => { req.onsuccess = () => done(req.result); req.onerror = () => fail(req.error); });
    const rememberFolder = async handle => {
        try {
            const store = await database("readwrite");
            await request(handle ? store.put(handle, "saves") : store.delete("saves"));
        } catch { /* sem IndexedDB: só não lembra da pasta */ }
    };

    async function readSave(file) {
        const show = extra => { state = { file: file.name, date: file.lastModified, ...extra }; renderSaveState(); };
        let buffer;
        try {
            buffer = await file.arrayBuffer();
        } catch {
            show({ error: "saveErrRead" });
            return false;
        }
        let cards;
        try {
            cards = window.GwentSave.ownedCards(window.GwentSave.read(buffer).cards, window.GWENT_MERGED);
        } catch (error) {
            show({ error: { format: "saveErrFormat", nogwent: "saveErrNogwent" }[error.code] || "saveErrCorrupt" });
            return false;
        }
        // Bug do jogo: o Eredin comprado em Kaer Trolde vira uma segunda cópia do inicial.
        const eredin = cards.get(4001) > 1 && !cards.has(4002);
        if (eredin) {
            cards.set(4001, 1);
            cards.set(4002, 1);
        }
        const next = cleanOwned(Object.fromEntries(cards));
        const change = replaceOwned(next, ({ added, removed }) => text("saveChanged", { added: added.length, removed: removed.length }));
        show({ owned: Object.keys(next).length, added: change.added, eredin });
        return true;
    }
    async function scanFolder() {
        if (!folder || busy) return;
        busy = true;
        try {
            const found = [];
            for await (const entry of folder.values()) {
                if (entry.kind !== "file" || !/\.sav$/i.test(entry.name)) continue;
                try {
                    found.push(await entry.getFile());
                } catch { /* apagado enquanto a pasta era lida */ }
            }
            found.sort((a, b) => b.lastModified - a.lastModified);
            const changed = found.slice(0, 20).map(f => f.name + f.lastModified).join() !== files.map(f => f.name + f.lastModified).join();
            files = found.slice(0, 20);
            const file = files.find(f => f.name === pinned) || files[0];
            if (!file) {
                state = { error: "saveNoFiles" };
                renderSaveState();
            } else if (applied !== file.name + file.lastModified) {
                if (await readSave(file)) applied = file.name + file.lastModified;
            } else if (changed) renderSaveState();
        } catch {
            stopWatching(false);
            state = { resume: true };
            renderSaveState();
        } finally {
            busy = false;
        }
    }
    function startWatching(handle) {
        folder = handle;
        applied = "";
        clearInterval(timer);
        timer = setInterval(() => { if (!document.hidden) scanFolder(); }, 15000);
        return scanFolder();
    }
    function stopWatching(forget) {
        clearInterval(timer);
        folder = forget ? null : folder;
        files = [];
        pinned = "";
        if (forget) rememberFolder(null);
    }
    async function pickFolder() {
        let handle;
        try {
            handle = await window.showDirectoryPicker({ id: "gwent-saves", startIn: "documents" });
        } catch {
            return; // fechou a janela
        }
        rememberFolder(handle);
        pinned = "";
        await startWatching(handle);
    }
    async function resumeFolder(ask) {
        if (!canWatch) return;
        try {
            const handle = folder || await request((await database("readonly")).get("saves"));
            if (!handle) return;
            folder = null;
            const options = { mode: "read" };
            const permission = ask ? await handle.requestPermission(options) : await handle.queryPermission(options);
            if (permission === "granted") return startWatching(handle);
            folder = handle;
            state = { resume: true };
            renderSaveState();
        } catch { /* sem pasta lembrada */ }
    }
    const countNames = list => {
        const count = new Map();
        for (const g of list) count.set(cardName(g), (count.get(cardName(g)) || 0) + 1);
        return [...count].map(([name, n]) => name + (n > 1 ? " ×" + n : "")).join(", ");
    };
    function actionButton(key, action) {
        const button = element("button", "index-secondary", text(key));
        button.type = "button";
        button.addEventListener("click", action);
        return button;
    }
    function renderSaveState() {
        const box = $("saveState");
        box.replaceChildren();
        $("saveFolder").hidden = !canWatch;
        if (!state) return;
        const locale = document.documentElement.lang;
        if (state.file) box.append(element("p", "save-file", "<strong>" + escapeHtml(state.file) + "</strong> · " + escapeHtml(new Date(state.date).toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" }))));
        if (state.error) box.append(element("p", "save-error", text(state.error)));
        if (state.owned !== undefined) {
            box.append(element("p", "", text("saveOwned", { n: state.owned, total: CARDS.length })));
            if (state.added.length && state.added.length <= 12) box.append(element("p", "", text("saveNew", { cards: countNames(state.added) })));
        }
        if (state.eredin) box.append(element("p", "save-note", text("saveEredin")));
        if (state.resume) return box.append(element("p", "", text("saveResumeText")), actionButton("saveResume", () => resumeFolder(true)));
        if (!folder) return;
        if (files.length) {
            const label = element("label", "save-pick", "<span>" + text("saveWhich") + "</span>");
            const select = element("select");
            select.append(new Option(text("saveNewest"), ""), ...files.map(f => new Option(f.name + " — " + new Date(f.lastModified).toLocaleString(locale, { dateStyle: "short", timeStyle: "short" }), f.name)));
            select.value = pinned;
            select.addEventListener("change", () => { pinned = select.value; scanFolder(); });
            label.append(select);
            box.append(label);
        }
        box.append(element("p", "save-watching", text("saveWatching")), actionButton("saveStop", () => { stopWatching(true); renderSaveState(); }));
    }

    /* ---------- Guia ---------- */
    let guideTab = storage.get("gwentGuideSelectedTab");
    if (!window.GWENT_GUIDE.some(tab => tab.tab === guideTab)) guideTab = "intro";
    const clock = s => [s >= 3600 && Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].filter(n => n !== false).map((n, i) => (i ? String(n).padStart(2, "0") : n)).join(":");

    function guideCards(list) {
        const box = element("div", "guide-card-grid");
        box.append(...list.map(g => {
            const figure = element("figure", "guide-card" + (owned[g] ? " is-owned" : ""), '<img alt="" loading="lazy"><figcaption>' + cardName(g) + (owned[g] ? ' <b class="guide-owned" title="' + text("obtained") + '">✓</b>' : "") + "</figcaption>");
            figure.firstChild.src = image(byIndex.get(g));
            return figure;
        }));
        return box;
    }
    function guideGroup(title, cards, note) {
        const box = element("div", "guide-obtain-group", "<h4>" + title + "</h4>" + (note ? "<p>" + text(note) + "</p>" : ""));
        box.append(guideCards(cards));
        return box;
    }
    function guideVideo(start) {
        const box = element("div", "guide-video");
        const url = "https://www.youtube.com/watch?v=" + window.GWENT_VIDEO + "&t=" + start + "s";
        const play = element("button", "guide-video-play", '<span aria-hidden="true">▶</span> ' + text("videoPlay", { time: clock(start) }));
        play.type = "button";
        play.addEventListener("click", () => {
            const frame = element("div", "guide-video-frame", '<iframe allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>');
            frame.firstChild.title = text("videoPlay", { time: clock(start) });
            frame.firstChild.src = "https://www.youtube-nocookie.com/embed/" + window.GWENT_VIDEO + "?start=" + start + "&autoplay=1";
            play.replaceWith(frame);
        });
        box.append(play, element("a", "guide-chapter-open", text("videoOpen") + " ↗"));
        Object.assign(box.lastChild, { href: url, target: "_blank", rel: "noopener" });
        return box;
    }
    const WHO = { "@scoia": "scoiaMerchant" };
    const placeAndWho = (place, who) => [named(place), named(WHO[who] || who)].filter(Boolean).join(" — ");
    function guideBlock(block) {
        if (block.box) {
            const title = block.box[0] === "{" ? fill(block.box) : text(block.box);
            const box = element("section", "guide-section", "<h3>" + title + (block.miss ? ' <span class="card-miss">' + text("missableTag") + "</span>" : "") + "</h3>");
            box.append(...block.b.flatMap(guideBlock));
            return [box];
        }
        if (block.v) return [guideVideo(block.v)];
        if (block.p) return [element("p", "guide-note", text(block.p))];
        if (block.w) return [element("div", "guide-warning", "<p>" + text(block.w) + "</p>")];
        if (block.h) return [element("h3", "guide-chapter-heading", block.h[0] === "{" ? fill(block.h) : text(block.h))];
        if (block.cards) return [guideCards(block.cards)];
        if (block.pool) return [guideCards(CARDS.filter(card => card.w && card.w[0][0] === "random").map(card => card.g))];
        if (block.shops) return block.shops.map(([place, who]) => guideGroup(placeAndWho(place, who), CARDS.filter(card => (card.w || []).some(w => w[0] === "shop" && w[1] === place && w[2] === who)).map(card => card.g)));
        if (block.win) return block.win.map(([place, who, cards, note]) => guideGroup(placeAndWho(place, who), cards, note));
        if (block.list) return [element("ol", "guide-location-list", block.list.map(item => "<li>" + placeAndWho(...item.split(" ")) + "</li>").join(""))];
        if (block.ol) return [element("ol", "guide-location-list", block.ol.map(key => "<li>" + text(key) + "</li>").join(""))];
        if (block.link) {
            const p = element("p", "guide-note", "<a></a>");
            Object.assign(p.firstChild, { href: block.link[1], textContent: block.link[0] + " ↗", target: "_blank", rel: "noopener" });
            return [p];
        }
        const link = element("a", "guide-map", '<img loading="lazy" alt="' + text("mapAlt") + '">');
        Object.assign(link, { href: root + "img/site/map-" + block.m + ".webp", target: "_blank", rel: "noopener", title: text("mapAlt") });
        link.firstChild.src = link.href;
        return [link];
    }
    function renderGuideTabs() {
        $("guideTabs").replaceChildren(...window.GWENT_GUIDE.map(({ tab, title }) => {
            const button = element("button", "index-tab", text(title));
            Object.assign(button, { type: "button", id: "guideTab-" + tab });
            button.setAttribute("role", "tab");
            button.setAttribute("aria-controls", "guidePanels");
            button.dataset.tab = tab;
            button.addEventListener("click", () => showGuide(tab));
            return button;
        }));
    }
    function showGuide(tab) {
        guideTab = tab;
        storage.set("gwentGuideSelectedTab", tab);
        for (const button of $("guideTabs").children) selectTab(button, button.dataset.tab === tab);
        const panel = element("section", "guide-tab-panel index-tab-panel");
        panel.setAttribute("role", "tabpanel");
        panel.setAttribute("aria-labelledby", "guideTab-" + tab);
        panel.append(...window.GWENT_GUIDE.find(entry => entry.tab === tab).blocks.flatMap(guideBlock));
        $("guidePanels").replaceChildren(panel);
    }

    /* ---------- Como jogar ---------- */
    let practice = null;
    const ABILITIES = [
        ["♟", "{spy}", "{dSpy}", [102, 16]], ["✚", "{medic}", "{dMedic}", [9, 365]], ["🤝", "{bond}", "{dBond}", [120]],
        ["⚔", "{morale}", "{dMorale}", [150]], ["↔", "{agile}", "{dAgile}", [455]], ["☷", "{muster}", "{dMuster}", [463, 460, 451]],
        ["★", "{hero}", "{aHero}", [7, 9, 400, 11]], ["☁", "{weatherT}", "<b>{c3}</b>: {dFrost}<br><b>{c4}</b>: {dFog}<br><b>{c5}</b>: {dRain}<br><b>{c6}</b>: {dClear}", [3, 4, 5, 6]],
        ["✦", "{c1}", "{dHorn}", [1, 12]], ["↩", "{c0}", "{dDecoy}", [0]], ["🔥", "{c2}", "{dScorch}", [2]]
    ];
    const BOARD = [["⚔️", "meleeT", "bMelee"], ["🏹", "rangedT", "bRanged"], ["🎯", "siegeT", "bSiege"], ["👑", "{leader}", "bLeader"], ["🃏", "trayTitle", "bTray"], ["🔢", "deckTitle", "bDeck"], ["⭐", "scoreT", "bScore"]];
    function renderStatic() {
        const faction = $("faction");
        const value = faction.value || "all";
        faction.replaceChildren(new Option(text("allFactions"), "all"), ...FACTIONS.map(f => new Option(factionName(f), f)), new Option(text("leaders"), "leaders"));
        faction.value = value;
        $("boardKey").replaceChildren(...BOARD.map(([icon, title, body]) => element("article", "board-key-item", '<span class="board-key-icon" aria-hidden="true">' + icon + "</span><div><h4>" + (title[0] === "{" ? fill(title) : text(title)) + "</h4><p>" + text(body) + "</p></div>")));
        $("abilities").replaceChildren(...ABILITIES.map(([icon, title, body, cards]) => {
            const block = element("article", "ability-block", '<div class="ability-copy"><span class="ability-symbol" aria-hidden="true">' + icon + "</span><h4>" + fill(title) + "</h4><p>" + fill(body) + '</p></div><div class="ability-cards"></div>');
            block.lastChild.append(...cards.map(g => {
                const card = byIndex.get(g);
                const figure = element("figure", "ability-card", '<img alt="" loading="lazy"><figcaption><strong>' + cardName(g) + "</strong><span>" + factionName(card.f) + "</span></figcaption>");
                figure.firstChild.src = image(card);
                return figure;
            }));
            return block;
        }));
    }
    function selectTab(button, active) {
        button.classList.toggle("is-active", active);
        button.setAttribute("aria-selected", String(active));
        button.tabIndex = active ? 0 : -1;
    }
    function showLearnTab(tab) {
        for (const button of document.querySelectorAll("[data-index-tab]")) selectTab(button, button.dataset.indexTab === tab);
        for (const panel of document.querySelectorAll("[data-index-panel]")) panel.hidden = panel.dataset.indexPanel !== tab;
        if (tab === "practice" && !practice) {
            practice = window.GwentPractice({ card: g => byIndex.get(g), image, text, cardName });
            practice.refresh();
        }
    }

    /* ---------- Páginas ---------- */
    let page = "home";
    const setTitle = () => {
        const title = { collection: "navCollection", index: "navLearn", guides: "navGuides" }[page];
        document.title = (title ? text(title) + " · " : "") + "Gwent — The Witcher 3 Remastered";
    };
    function showPage(next, push) {
        page = next in PAGES ? next : "home";
        for (const id of Object.keys(PAGES)) $(id + "Page").hidden = id !== page;
        for (const button of document.querySelectorAll("[data-page]")) button.classList.toggle("active", button.dataset.page === page);
        if (page === "guides" && window.GWENT_TEXT) showGuide(guideTab);
        if (push) {
            try { history.pushState({ page }, "", root + PAGES[page]); } catch { /* aberto direto do disco */ }
            scrollTo(0, 0);
        }
        if (window.GWENT_TEXT) setTitle();
        closeMenus();
    }
    function pageFromAddress() {
        const wanted = new URLSearchParams(location.search).get("p");
        if (wanted in PAGES) return wanted;
        const path = location.href.startsWith(root) ? location.pathname.slice(new URL(root).pathname.length).replace(/\/$/, "") : "";
        return Object.keys(PAGES).find(id => PAGES[id] === path) || "home";
    }
    function closeMenus() {
        document.body.classList.remove("menu-is-open");
        $("siteNav").classList.remove("open");
        $("menuBackdrop").classList.remove("open");
        $("sidebarToggle").setAttribute("aria-expanded", "false");
        $("languageMenu").hidden = true;
        $("languageTrigger").setAttribute("aria-expanded", "false");
    }

    function wire() {
        for (const button of document.querySelectorAll("[data-page], [data-open-page]")) button.addEventListener("click", () => {
            showPage(button.dataset.page || button.dataset.openPage, true);
            if ("openSave" in button.dataset) $("savePanel").scrollIntoView();
        });
        $("homeLogoLink").addEventListener("click", event => { event.preventDefault(); showPage("home", true); });
        addEventListener("popstate", () => showPage(pageFromAddress(), false));
        $("sidebarToggle").addEventListener("click", () => {
            const open = !document.body.classList.contains("menu-is-open");
            closeMenus();
            document.body.classList.toggle("menu-is-open", open);
            $("siteNav").classList.toggle("open", open);
            $("menuBackdrop").classList.toggle("open", open);
            $("sidebarToggle").setAttribute("aria-expanded", String(open));
        });
        $("menuBackdrop").addEventListener("click", closeMenus);
        addEventListener("keydown", event => { if (event.key === "Escape") closeMenus(); });

        $("languageMenu").append(...LANGUAGES.map(([code, label]) => {
            const button = element("button", "", label);
            Object.assign(button, { type: "button", lang: code });
            button.addEventListener("click", () => { closeMenus(); setLanguage(code, true); });
            return button;
        }));
        $("languageTrigger").addEventListener("click", event => {
            event.stopPropagation();
            $("languageMenu").hidden = !$("languageMenu").hidden;
            $("languageTrigger").setAttribute("aria-expanded", String(!$("languageMenu").hidden));
        });
        document.addEventListener("click", event => {
            if (!event.target.closest(".language-picker")) {
                $("languageMenu").hidden = true;
                $("languageTrigger").setAttribute("aria-expanded", "false");
            }
        });

        for (const id of ["filter", "groupFilter", "faction"]) $(id).addEventListener("change", renderCollection);
        $("search").addEventListener("input", renderCollection);
        $("toggleAllButton").addEventListener("click", () => {
            const remove = visible.every(card => owned[card.g]);
            const next = { ...owned };
            for (const card of visible) {
                if (remove) delete next[card.g];
                else next[card.g] = next[card.g] || 1;
            }
            replaceOwned(next, ({ added, removed }) => text("saveChanged", { added: added.length, removed: removed.length }));
        });

        const openFile = async file => {
            stopWatching(true);
            showPage("collection", page !== "collection");
            await readSave(file);
            $("savePanel").scrollIntoView();
        };
        const picker = (button, input, use) => {
            $(button).addEventListener("click", () => $(input).click());
            $(input).addEventListener("change", () => {
                const file = $(input).files[0];
                $(input).value = "";
                if (file) use(file);
            });
        };
        picker("saveFile", "saveInput", openFile);
        $("saveFolder").addEventListener("click", pickFolder);
        $("savePathCode").addEventListener("click", () => getSelection().selectAllChildren($("savePathCode")));
        const dragging = on => document.body.classList.toggle("is-dropping", on);
        addEventListener("dragover", event => {
            if (![...event.dataTransfer.types].includes("Files")) return;
            event.preventDefault();
            dragging(true);
        });
        addEventListener("dragleave", event => { if (!event.relatedTarget) dragging(false); });
        addEventListener("drop", event => {
            dragging(false);
            const file = event.dataTransfer.files[0];
            if (!file) return;
            event.preventDefault();
            openFile(file);
        });
        addEventListener("focus", () => scanFolder());
        document.addEventListener("visibilitychange", () => { if (!document.hidden) scanFolder(); });

        $("backupExport").addEventListener("click", () => {
            const link = element("a");
            link.href = URL.createObjectURL(new Blob([JSON.stringify({ gwent: 2, owned }, null, 1)], { type: "application/json" }));
            link.download = "gwent-checklist.json";
            link.click();
            setTimeout(() => URL.revokeObjectURL(link.href), 1000);
        });
        picker("backupImport", "backupInput", async file => {
            try {
                const data = JSON.parse(await file.text());
                if (data.gwent !== 2 || typeof data.owned !== "object") throw new Error("format");
                replaceOwned(cleanOwned(data.owned), ({ added, removed }) => text("saveChanged", { added: added.length, removed: removed.length }));
            } catch {
                toast(text("backupBad"));
            }
        });

        for (const button of document.querySelectorAll("[data-index-tab]")) button.addEventListener("click", () => showLearnTab(button.dataset.indexTab));
        for (const button of document.querySelectorAll("[data-go-index-tab]")) button.addEventListener("click", () => {
            showLearnTab(button.dataset.goIndexTab);
            $("indexPage").scrollIntoView();
        });
        for (const list of document.querySelectorAll("[role=tablist]")) list.addEventListener("keydown", event => {
            const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
            if (!step) return;
            const tabs = [...list.children];
            const next = tabs[(tabs.indexOf(document.activeElement) + step + tabs.length) % tabs.length];
            next.focus();
            next.click();
        });
    }

    async function start() {
        loadCollection();
        wire();
        showLearnTab("intro");
        const query = location.search; // o endereço é limpo logo abaixo
        const wanted = detectLanguage();
        const first = pageFromAddress();
        showPage(first, false);
        if (new URLSearchParams(location.search).has("p")) {
            try { history.replaceState({ page: first }, "", root + PAGES[first]); } catch { /* aberto direto do disco */ }
        }
        await setLanguage(wanted, new URLSearchParams(query).has("lang"));
        renderFans();
        resumeFolder(false);
    }
    start();
})();
