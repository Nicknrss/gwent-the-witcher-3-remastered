/* Confere os dados e os textos, e o leitor de save com um arquivo sintético. Uso: node tests/check.js */
"use strict";
const fs = require("fs");
const path = require("path");
const assert = require("assert");
const root = path.join(__dirname, "..");
const LANGS = ["pt", "en", "es", "fr", "de", "it", "pl", "ru"];
global.window = {};
for (const file of ["cards", "guide", ...LANGS.flatMap(l => ["lang/" + l, "names/" + l])]) require(path.join(root, "js", file + ".js"));
const { GWENT_CARDS: cards, GWENT_GUIDE: guide, GWENT_TEXT: texts, GWENT_NAMES: names, GWENT_MERGED: merged } = window;
const Save = require("../js/save-reader.js");

// Textos: mesmas chaves e mesmos marcadores em todos os idiomas, e todo nome citado existe.
const VARS = new Set("n total added removed cards who where quest card row max time".split(" "));
const tokens = value => [...value.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort().join();
const problems = [];
for (const lang of LANGS) {
    for (const key of new Set([...Object.keys(texts.pt), ...Object.keys(texts[lang])])) {
        const value = texts[lang][key];
        if (!value || !texts.pt[key]) { problems.push(lang + ": chave " + key); continue; }
        if (new Set(tokens(value).split(",")).size !== new Set(tokens(texts.pt[key]).split(",")).size) problems.push(lang + "." + key + ": marcadores " + tokens(value) + " ≠ " + tokens(texts.pt[key]));
        for (const token of tokens(value).split(",").filter(Boolean)) if (!VARS.has(token) && !names[lang].s[token] && !texts[lang][token] && !names[lang].cards[token.slice(1)]) problems.push(lang + "." + key + ": {" + token + "}");
    }
    for (const card of cards) if (!names[lang].cards[card.g]) problems.push(lang + ": carta " + card.g);
}
// Tudo o que a página, o app e o guia citam existe.
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const used = new Set([...html.matchAll(/data-t(?:-aria|-placeholder|-alt)?="(\w+)"/g)].map(m => m[1]));
for (const file of ["app", "practice"]) for (const m of fs.readFileSync(path.join(root, "js", file + ".js"), "utf8").matchAll(/\b(?:text|t|say|actionButton)\("(\w+)"/g)) used.add(m[1]);
const known = key => names.pt.s[key] || texts.pt[key];
const ids = new Set(cards.map(card => card.g));
const who = value => (value === "@scoia" ? "scoiaMerchant" : value);
(function walk(blocks) {
    for (const b of blocks) {
        for (const key of [b.p, b.w, ...(b.ol || [])]) if (key) used.add(key);
        const places = [...(b.shops || []), ...(b.win || []), ...(b.list || []).map(item => item.split(" "))];
        for (const [place, person, , note] of places) {
            for (const key of [place, who(person)]) if (key && !known(key)) problems.push("guia: " + key);
            if (note) used.add(note);
        }
        for (const [place, person] of b.shops || []) if (!cards.some(c => (c.w || []).some(w => w[0] === "shop" && w[1] === place && w[2] === person))) problems.push("guia: loja vazia " + place + " " + person);
        for (const g of [...(b.cards || []), ...(b.win || []).flatMap(w => w[2])]) if (!ids.has(g)) problems.push("guia: carta " + g);
        if (b.m && !fs.existsSync(path.join(root, "img/site/map-" + b.m + ".webp"))) problems.push("guia: mapa " + b.m);
        if (b.b) walk(b.b);
    }
})(guide.flatMap(tab => { used.add(tab.title); return tab.blocks; }));
for (const key of used) if (!texts.pt[key]) problems.push("texto ausente: " + key);
for (const card of cards) {
    for (const w of card.w || []) for (const key of w.slice(1)) if (key && !known(key)) problems.push("carta " + card.g + ": " + key);
    if (!card.noart) for (const look of card.looks || [null]) if (!fs.existsSync(path.join(root, "img/cards", (card.art || card.g) + (look ? "-" + look : "") + ".webp"))) problems.push("imagem " + card.g);
    if (!card.start && !card.w) problems.push("carta sem origem: " + card.g);
}
assert.deepStrictEqual(problems, []);

// Save sintético com a mesma estrutura do jogo.
function buildSave(entries, options = {}) {
    const NAMES = ["CR4GwintManager", "SBCollectionCard", "cardIndex", "numCopies", "Int32", "GwintDecks"].filter(n => n !== options.without);
    const id = n => NAMES.indexOf(n) + 1;
    const u16 = n => { const b = Buffer.alloc(2); b.writeUInt16LE(n); return b; };
    const i32 = n => { const b = Buffer.alloc(4); b.writeInt32LE(n); return b; };
    const value = (n, v) => Buffer.concat([Buffer.from("VL"), u16(id(n)), u16(id("Int32")), i32(v)]);
    const block = n => Buffer.concat([Buffer.from("BS"), u16(id(n))]);
    const header = 28;
    const gwent = Buffer.concat([block("CR4GwintManager"), ...entries.flatMap(([g, n]) => [block("SBCollectionCard"), value("cardIndex", g), value("numCopies", n)]), block("GwintDecks"), value("cardIndex", 999), value("numCopies", 5)]);
    const start = Buffer.concat([Buffer.from("SAV3"), Buffer.alloc(20)]);
    const nm = header + start.length + gwent.length;
    const table = Buffer.concat([Buffer.from("NM"), Buffer.from("MANU"), i32(NAMES.length), i32(0), ...NAMES.map(n => Buffer.concat([Buffer.from([n.length]), Buffer.from(n)])), Buffer.from("ENOD")]);
    const footer = Buffer.concat([i32(nm), Buffer.alloc(6)]);
    const vt = nm + table.length + footer.length;
    const data = Buffer.concat([start, gwent, table, footer, i32(1), i32(header + start.length), i32(gwent.length), i32(vt), Buffer.from("SE")]);
    // LZ4 só com literais: um bloco válido e simples.
    const extra = [];
    if (data.length >= 15) { let rest = data.length - 15; while (rest >= 255) { extra.push(255); rest -= 255; } extra.push(rest); }
    const packed = Buffer.concat([Buffer.from([Math.min(15, data.length) << 4, ...extra]), data]);
    return Buffer.concat([Buffer.from("SNFHFZLC"), i32(1), i32(header), i32(packed.length), i32(data.length), i32(0), packed]);
}
const read = buffer => Save.read(buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.length));
const good = buildSave([[7, 1], [9, 0], [130, 3], [4001, 2]]);
const result = read(good).cards;
assert.deepStrictEqual([...result], [[7, 1], [130, 3], [4001, 2]], "0 cópias não conta e os baralhos ficam de fora");
assert.deepStrictEqual([...Save.ownedCards(result, merged).keys()].sort((a, b) => a - b), [7, 130, 131, 132, 4001]);
const failsWith = (buffer, code) => assert.throws(() => read(buffer), error => error.code === code);
failsWith(Buffer.from("isto não é um save do jogo"), "format");
failsWith(good.subarray(0, good.length - 40), "corrupt");
failsWith(buildSave([[7, 1]], { without: "CR4GwintManager" }), "nogwent");
if (process.argv[2]) fs.writeFileSync(process.argv[2], good);
console.log("ok: " + cards.length + " cartas, " + Object.keys(texts.pt).length + " textos × " + LANGS.length + " idiomas, leitor de save");
