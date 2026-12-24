/*
 * Conteúdo do guia, sem texto preso a um idioma:
 *  - {nome} em um texto vira o nome oficial do jogo (js/names) e {c109} vira o nome da carta 109;
 *  - "p"/"w" são chaves de texto de js/lang; "shops" e "cards" são montados com os dados de js/cards.js.
 */
window.GWENT_VIDEO = "kOMetl4waf8";
window.GWENT_GUIDE = [
    { tab: "intro", title: "tabIntro", blocks: [
        { w: "intro1" }, { w: "intro2" }, { p: "intro3" }
    ] },
    { tab: "starting", title: "tabStarting", blocks: [
        { v: 95 }, { p: "start1" },
        { cards: [3, 5, 4, 6] },
        { h: "{north}" }, { cards: [106, 107, 108, 111, 112, 113, 114, 115, 116, 120, 121, 125, 135, 136, 145, 146, 150, 160, 175] },
        { h: "leaders" }, { cards: [1001, 2001, 3001, 4001] }, { p: "start2" }
    ] },
    { tab: "buying", title: "tabBuying", blocks: [
        { p: "buy1" },
        { box: "{wo}", b: [{ v: 323 }, { m: "white-orchard" }, { shops: [["wo", "elsa"]] }, { win: [["wo", "scholar", [13], "zoltanMissed"]] }] },
        { box: "{vizima}", b: [{ v: 360 }, { win: [["vizima", "yen", [28], "roachNote"], ["vizima", "noble", [1003]]] }] },
        { box: "{velen}", b: [{ v: 598 }, { m: "velen" }, { w: "buyClaywich" }, { shops: [["cross", "innkeep"], ["mid", "merchant"], ["lind", "merchant"], ["clay", "merchant"], ["crow", "merchant"], ["crow", "quarter"]] }] },
        { box: "{novigrad}", b: [{ v: 1045 }, { m: "novigrad" }, { shops: [["sturgeon", "innkeep"], ["passi", "serenity"], ["king", "olivier"], ["cats", "innkeep"], ["cunny", "innkeep"]] }] },
        { box: "{oxenfurt}", b: [{ m: "oxenfurt" }, { shops: [["alch", "stjepan"]] }] },
        { box: "{skellige}", b: [{ v: 1341 }, { p: "buySkellige" }, { m: "skellige-1" }, { m: "skellige-2" }, { shops: [["kth", "innkeep"], ["svor", "innkeep"], ["arin", "innkeep"], ["harv", "innkeep"], ["uri", "innkeep"]] }, { p: "buyEredin" }] },
        { box: "Hearts of Stone", b: [{ v: 1684 }, { m: "hos" }, { shops: [["mill", "merchant"], ["cars", "merchant"]] }] }
    ] },
    { tab: "quests", title: "tabQuests", blocks: [
        { p: "quest1" },
        { box: "{velenPlayers}", b: [{ v: 1796 }, { p: "questVelen" }, { win: [["crow", "baron", [109]], ["benek", "soothsayer", [476]], ["oreton", "boatwright", [200]], ["mid", "haddy", [100, 4004]]] }] },
        { box: "{innkeeps}", b: [{ v: 2143 }, { win: [["alch", "stjepan", [9]], ["king", "olivier", [203]], ["cross", "innkeep", [201]]] }, { w: "questOlivier" }] },
        { box: "{bigCity}", b: [{ p: "questCity" }, { win: [["hierarch", "vimme", [8]], ["passi", "serenity", [202]]] }, { w: "questCityLog" }] },
        { box: "{skelligeStyle}", b: [{ v: 2198 }, { win: [["hindar", "ermion", [403], "questErmion"], ["gedy", "gremist", [16], "questGremist"], ["kaertrolde", "crach", [400]], ["kth", "sjusta", [309]], ["kaermuire", "lugos", [2003, 464]]] }, { win: [["gedy", "shock", [303]]] }] },
        { box: "{junior}", b: [{ v: 2490 }, { p: "questJunior" }, { w: "questNoZoltan" }, { win: [["novigrad", "dijkstra", [102]]] }] },
        { box: "{lifeDeath}", miss: 1, b: [{ v: 2605 }, { w: "missCiri" }, { win: [["novigrad", "@scoia", [10, 3003]]] }, { p: "questLife" }, { w: "missLife" }, { cards: [306, 463, 12] }] },
        { box: "{oldPals}", miss: 1, b: [{ v: 2782 }, { p: "questPals" }, { w: "questDandelion" }, { win: [["novigrad", "zoltan", [300]], ["", "roche", [301]], ["", "thaler", [7]]] }, { w: "missPals" }] },
        { box: "{thread}", miss: 1, b: [{ p: "questThread" }, { win: [["skellige", "", [457], "questNekker"], ["novigrad", "lambert", [11], "questLambert"]] }] },
        { box: "{dangerous}", miss: 1, b: [{ p: "questDangerous" }, { w: "missDangerous" }, { cards: [208, 302, 101] }] },
        { box: "{highStakes}", miss: 1, b: [{ w: "missHigh" }, { win: [["passi", "bernard", [1004]], ["passi", "sasha", [2004]], ["passi", "finneas", [3004]], ["passi", "tybalt", [4003]]] }] }
    ] },
    { tab: "missable", title: "tabMissable", blocks: [
        { p: "miss1" }, { v: 2630 },
        { box: "{ugly}", b: [{ w: "missCiri" }, { cards: [10, 3003] }] },
        { box: "{lifeDeath}", b: [{ v: 2674 }, { w: "missLife" }, { cards: [306, 463, 12] }] },
        { box: "{oldPals}", b: [{ w: "missPals" }, { cards: [300, 301, 7] }] },
        { box: "{thread}", b: [{ p: "questLambert" }, { cards: [11] }] },
        { box: "{dangerous}", b: [{ w: "missDangerous" }, { cards: [208, 302, 101] }] },
        { box: "{highStakes}", b: [{ v: 3150 }, { w: "missHigh" }, { cards: [1004, 2004, 3004, 4003] }] },
        { box: "Hearts of Stone", b: [{ w: "missOdimm" }, { cards: [18] }, { p: "missCow" }, { cards: [20] }] }
    ] },
    { tab: "random", title: "tabRandom", blocks: [
        { v: 3294 }, { p: "random1" }, { w: "random2" },
        { box: "{novigrad}", b: [{ m: "random-novigrad" }, { list: ["electors alchemist", "farcorners elihal", "fish smith", "fish merchant", "gildorf merchant", "glory kate", "glory herbalist", "hierarch bookseller", "lace merchant", "oxgate alchemist", "silverton smith", "silverton shopkeeper", "silverton merchant", "bits shark", "bits merchant", "tretogor merchant", "cunny innkeep", "sturgeon innkeep", "nowhere innkeep", "cats innkeep"] }] },
        { box: "{velen}", b: [{ m: "random-velen" }, { list: ["blackbough smith", "blackbough merchant", "clay merchant", "clay distress", "crow fergus", "crow merchant", "crow quarter", "crow yoana", "downwarren merchant", "lind smith", "lind merchant", "mid armorer", "mid merchant", "camp officer", "oreton merchant"] }] },
        { box: "{skellige}", b: [{ m: "random-skellige" }, { list: ["arin smith", "arin innkeep", "ardskellig herbalist", "blandare merchant", "fayrlund smith", "fayrlund merchant", "fyresdal smith", "fyresdal merchant", "harv smith", "harv innkeep", "holmstein merchant", "kaermuire armorer", "kaermuire smith", "kaertrolde armorer", "kaertrolde smith", "kaertrolde herbalist", "kth innkeep", "larvik armorer", "larvik innkeep", "larvik merchant", "svor smith", "svor innkeep", "svor merchant", "uri armorer", "uri smith", "uri innkeep"] }] },
        { box: "{oxenfurt}", b: [{ m: "random-oxenfurt" }] },
        { box: "randomPool", b: [{ pool: 1 }] }
    ] },
    { tab: "dlc", title: "tabDlc", blocks: [
        { box: "Hearts of Stone", b: [{ v: 3460 }, { win: [["oxenfurt", "hilbert", [18], "missOdimm"], ["oxenfurt", "olgierd", [478]], ["clinic", "shani", [17], "hosShani"], ["mill", "merchant", [19], "hosCircus"], ["cars", "merchant", [368], "wSchirru"]] }, { p: "missCow" }, { cards: [20] }] },
        { box: "Blood and Wine", b: [{ v: 3692 }, { p: "baw1" }, { p: "baw2" }, { p: "baw3" }] }
    ] },
    { tab: "eredin", title: "tabEredin", blocks: [
        { v: 3822 }, { p: "eredin1" }, { cards: [4002] }, { p: "eredin2" }, { ol: ["eredinS1", "eredinS2", "eredinS3", "eredinS4"] },
        { link: ["Missing Gwent Cards Tracker And Trader Remaster — Nexus Mods", "https://www.nexusmods.com/witcher3/mods/13133"] }, { p: "eredin3" }
    ] },
    { tab: "conclusion", title: "tabEnd", blocks: [
        { v: 4146 }, { p: "end1" }, { p: "end2" }, { link: ["witcher3map.com", "https://witcher3map.com/"] }
    ] }
];
