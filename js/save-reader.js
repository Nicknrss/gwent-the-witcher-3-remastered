/*
 * Lê a coleção de Gwent de um save (.sav) de The Witcher 3 no PC.
 * Tudo acontece no navegador: nada é enviado para lugar nenhum e o save nunca é alterado.
 *
 * Formato: "SNFHFZLC" + tabela de blocos LZ4. Descompactado, o fim do arquivo aponta para uma
 * tabela de nomes ("MANU") e uma tabela de variáveis; a coleção fica no bloco CR4GwintManager.
 */
(function (root, factory) {
    const api = factory();
    if (typeof module === "object" && module.exports) module.exports = api;
    else root.GwentSave = api;
})(typeof self !== "undefined" ? self : this, function () {
    "use strict";

    const MAX_SIZE = 512 * 1024 * 1024;

    class SaveError extends Error {
        /** code: "format" (não é um save de W3), "corrupt" (incompleto) ou "nogwent" (sem dados de Gwent). */
        constructor(code, detail) {
            super(code + (detail ? ": " + detail : ""));
            this.code = code;
        }
    }

    const ascii = (bytes, at, length) => String.fromCharCode(...bytes.subarray(at, at + length));

    function unlz4(src, dst, start, end) {
        // Nenhuma função interna pode alterar "i": o compilador Maglev do Chrome errava a primeira leitura da página.
        let i = 0;
        let o = start;
        while (i < src.length) {
            const token = src[i++];
            let literals = token >> 4;
            let match = (token & 15) + 4;
            let byte = 255;
            if (literals === 15) while (byte === 255) {
                if (i >= src.length) throw new SaveError("corrupt", "lz4");
                byte = src[i++];
                literals += byte;
            }
            if (i + literals > src.length || o + literals > end) throw new SaveError("corrupt", "lz4");
            dst.set(src.subarray(i, i + literals), o);
            i += literals;
            o += literals;
            if (i >= src.length) break;
            const offset = src[i] | (src[i + 1] << 8);
            i += 2;
            if (match === 19) for (byte = 255; byte === 255;) {
                if (i >= src.length) throw new SaveError("corrupt", "lz4");
                byte = src[i++];
                match += byte;
            }
            const from = o - offset;
            const stop = o + match;
            if (!offset || from < start || stop > end) throw new SaveError("corrupt", "lz4");
            // A cópia pode se sobrepor a si mesma: é feita em pedaços que dobram de tamanho.
            while (o < stop) {
                const size = Math.min(o - from, stop - o);
                dst.copyWithin(o, from, from + size);
                o += size;
            }
        }
        if (o !== end) throw new SaveError("corrupt", "lz4");
    }

    function decompress(bytes) {
        if (bytes.length < 16 || ascii(bytes, 0, 8) !== "SNFHFZLC") throw new SaveError("format");
        const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
        const count = view.getInt32(8, true);
        const header = view.getInt32(12, true);
        if (count < 1 || header < 16 + count * 12 || header > bytes.length) throw new SaveError("corrupt", "header");
        const chunks = [];
        let total = header;
        for (let i = 0; i < count; i++) {
            const packed = view.getInt32(16 + i * 12, true);
            const size = view.getInt32(20 + i * 12, true);
            if (packed < 0 || size < 0) throw new SaveError("corrupt", "chunk");
            chunks.push([packed, size]);
            total += size;
        }
        if (total > MAX_SIZE) throw new SaveError("corrupt", "size");
        const out = new Uint8Array(total);
        let from = header;
        let to = header;
        for (const [packed, size] of chunks) {
            if (from + packed > bytes.length) throw new SaveError("corrupt", "truncated");
            unlz4(bytes.subarray(from, from + packed), out, to, to + size);
            from += packed;
            to += size;
        }
        return out;
    }

    function readNames(data, view, at) {
        if (ascii(data, at, 4) !== "MANU") throw new SaveError("corrupt", "names");
        const count = view.getInt32(at + 4, true);
        const names = [""];
        let p = at + 12;
        for (let i = 0; i < count; i++) {
            const length = data[p++];
            names.push(ascii(data, p, length));
            p += length;
        }
        return names;
    }

    /** Devolve { cards: Map(id da carta no jogo -> cópias) }. */
    function read(buffer) {
        const data = decompress(new Uint8Array(buffer));
        const view = new DataView(data.buffer);
        try {
            const end = data.length;
            if (ascii(data, end - 2, 2) !== "SE") throw new SaveError("corrupt", "footer");
            const table = view.getInt32(end - 6, true);
            const names = readNames(data, view, view.getInt32(table - 10, true) + 2);
            const id = name => names.indexOf(name);
            const manager = id("CR4GwintManager");
            const cardIndex = id("cardIndex");
            const numCopies = id("numCopies");
            const decks = id("GwintDecks");
            if (manager < 1 || cardIndex < 1 || numCopies < 1) throw new SaveError("nogwent");

            const isTag = (at, a, b, name) => data[at] === a && data[at + 1] === b && view.getUint16(at + 2, true) === name;
            const BS = [66, 83];
            const VL = [86, 76];
            const variables = view.getInt32(table, true);
            for (let i = 0; i < variables; i++) {
                const start = view.getInt32(table + 4 + i * 8, true);
                const size = view.getInt32(table + 8 + i * 8, true);
                if (start < 0 || start + 4 > end || !isTag(start, ...BS, manager)) continue;
                const cards = new Map();
                let current = null;
                // A coleção vem antes de "GwintDecks"; dali em diante são os baralhos montados.
                for (let p = start + 4; p + 10 <= start + size;) {
                    if (decks > 0 && isTag(p, ...BS, decks)) break;
                    if (isTag(p, ...VL, cardIndex)) {
                        current = view.getInt32(p + 6, true);
                        p += 10;
                    } else if (isTag(p, ...VL, numCopies)) {
                        const copies = view.getInt32(p + 6, true);
                        // O jogo deixa registros com 0 cópias: a carta não está na coleção.
                        if (current !== null && copies > 0) cards.set(current, (cards.get(current) || 0) + copies);
                        current = null;
                        p += 10;
                    } else p++;
                }
                return { cards };
            }
        } catch (error) {
            if (error instanceof SaveError) throw error;
            throw new SaveError("corrupt", error.message);
        }
        throw new SaveError("nogwent");
    }

    /** Completa os IDs que o jogo juntou: as cópias extras do grupo valem pelas cartas iguais que faltam. */
    function ownedCards(cards, merged) {
        const owned = new Map(cards);
        for (const group of merged) {
            let spare = group.reduce((sum, g) => sum + Math.max(0, (cards.get(g) || 0) - 1), 0);
            for (const g of group) {
                if (!owned.has(g) && spare > 0) {
                    owned.set(g, 1);
                    spare--;
                }
            }
        }
        return owned;
    }

    return { read, ownedCards, SaveError };
});
