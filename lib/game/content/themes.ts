import type { Relation } from "../types.ts";

export interface Prop {
  name: string;
  aliases: string[];
  description: string;
}

export interface Fixture extends Prop {
  id: string;
  /** How a clue points here without naming it: "where the books stand". */
  pointer: string;
  /** Places something can be concealed here. */
  hides: Relation[];
}

export interface Motif {
  /** Fixture the things are described with. */
  fixture: string;
  noun: string;
  plural: string;
  /** `{n}` is replaced with a number word. */
  sentence: string;
}

export interface Theme {
  id: string;
  title: string;
  intro: string[];
  escapeText: string[];
  exit: Prop;
  fixtures: Fixture[];
  /** A locked box, and the unusual thing that opens it. */
  strongbox: { box: Prop; opener: Prop; openText: string };
  /** The way out on key days, and the wall of numbered places it hides in. */
  key: Prop;
  cabinet: Prop & { slot: string };
  motifs: Motif[];
  /** The two halves of the revealing tool, and what they make. */
  tool: { base: Prop; part: Prop; result: Prop; joinText: string; useText: string };
  /** Fixtures with a blank stretch that can carry hidden writing. */
  canvases: string[];
  ambience: string[];
}

export const THEMES: Theme[] = [
  {
    id: "clockmaker",
    title: "The Clockmaker's Study",
    intro: [
      "You wake in a high-backed chair with the taste of cold tea in your mouth. The study is small, panelled in dark wood, and lit by one oil lamp that someone has thoughtfully left burning.",
      "Across the room the only door has no handle, just a brass plate set where a handle ought to be. Around you, every clock has stopped.",
    ],
    escapeText: [
      "Somewhere behind the panelling a great spring lets go. Every clock in the study begins to tick at once, and the door swings inward on the smell of rain.",
      "You step through before it can change its mind.",
    ],
    strongbox: {
      box: { name: "music box", aliases: ["box"], description: "A rosewood music box, shut tight, with a square socket in one side." },
      opener: { name: "tiny crank", aliases: ["crank", "handle"], description: "A crank no longer than your finger, with a square end." },
      openText: "The crank turns, three thin notes play, and the lid lifts.",
    },
    key: { name: "study key", aliases: ["key", "brass key"], description: "A long brass key with a clock face for a bow." },
    cabinet: { name: "parts cabinet", aliases: ["cabinet", "drawers", "drawer"], description: "A wall of tiny drawers for clock parts, numbered 1 to 99.", slot: "drawer" },
    exit: {
      name: "study door",
      aliases: ["door", "brass plate", "plate", "exit", "way out"],
      description:
        "Heavy oak with no handle. Where one should be is a brass plate.",
    },
    fixtures: [
      { id: "desk", name: "writing desk", aliases: ["desk", "table", "bureau"], pointer: "where letters are written", description: "A broad writing desk with a green leather top, ringed with old cup stains.", hides: ["under", "inside", "on"] },
      { id: "shelf", name: "bookshelf", aliases: ["shelf", "shelves", "books", "bookcase"], pointer: "where the manuals stand", description: "A bookshelf that stands a finger's width out from the wall. Most of the spines are manuals on escapements.", hides: ["behind", "on", "inside"] },
      { id: "rug", name: "rug", aliases: ["carpet", "mat"], pointer: "the thing you wipe your feet on", description: "A threadbare rug with one corner that will not lie flat.", hides: ["under"] },
      { id: "portrait", name: "portrait", aliases: ["painting", "picture", "frame", "clockmaker"], pointer: "the face that watches you", description: "A portrait of the clockmaker, holding a watch and looking faintly amused. It hangs a little crooked.", hides: ["behind"] },
      { id: "workbench", name: "workbench", aliases: ["bench"], pointer: "where the springs are mended", description: "A workbench strewn with tweezers, mainsprings and tiny screws sorted into saucers.", hides: ["under", "on", "inside"] },
      { id: "chair", name: "armchair", aliases: ["chair", "cushion", "seat"], pointer: "the seat you woke in", description: "The chair you woke in. Its cushion is lumpy.", hides: ["under", "behind"] },
      { id: "fireplace", name: "fireplace", aliases: ["hearth", "mantel", "mantelpiece", "chimney", "grate"], pointer: "where a fire once burned", description: "A cold fireplace under a marble mantel. The ash is days old.", hides: ["inside", "on", "behind"] },
      { id: "clock", name: "longcase clock", aliases: ["clock", "grandfather clock", "clocks"], pointer: "the tallest timekeeper", description: "A longcase clock taller than you, stopped with its pendulum held to one side.", hides: ["behind", "inside"] },
    ],
    motifs: [
      { fixture: "desk", noun: "quill", plural: "quills", sentence: "{n} quills stand in a jar." },
      { fixture: "shelf", noun: "red book", plural: "red books", sentence: "Among the manuals are {n} red books." },
      { fixture: "workbench", noun: "gear", plural: "brass gears", sentence: "{n} brass gears lie in a row." },
      { fixture: "fireplace", noun: "candle", plural: "candle stubs", sentence: "{n} candle stubs crowd the mantel." },
      { fixture: "portrait", noun: "button", plural: "buttons", sentence: "The sitter's waistcoat has {n} buttons." },
      { fixture: "clock", noun: "star", plural: "painted stars", sentence: "{n} painted stars circle the dial." },
    ],
    tool: {
      base: { name: "pocket lantern", aliases: ["lantern", "torch"], description: "A little brass lantern with a fresh wick and an empty frame where its glass belongs." },
      part: { name: "violet lens", aliases: ["lens", "violet glass", "glass"], description: "A round lens of deep violet glass, the right size to sit in some small frame." },
      result: { name: "violet lantern", aliases: ["lantern", "lamp", "uv lantern", "violet light"], description: "The lantern, fitted with violet glass. It throws a strange light that picks out things ordinary light misses." },
      joinText: "The violet lens seats into the lantern's frame with a neat click, and the wick catches. The light it throws is deep and strange.",
      useText: "You hold the violet light close to the {target}.",
    },
    canvases: ["desk", "portrait", "fireplace", "clock", "shelf"],
    ambience: ["A floorboard settles.", "The lamp flame leans, then straightens.", "Rain ticks against something beyond the wall."],
  },
  {
    id: "lighthouse",
    title: "The Keeper's Room",
    intro: [
      "You come to on a narrow cot, salt on your lips. A round stone room, one porthole too small to climb through, and the sea working loudly somewhere below.",
      "The only way down is an iron hatch in the floor. It has been shut from this side, by someone who liked puzzles more than you do.",
    ],
    escapeText: [
      "Bolts draw back one after another, deep in the iron. The hatch lifts on its own weight and a cold draught comes up the spiral stair.",
      "Far above you, the great lamp turns over once, as if to see you off.",
    ],
    strongbox: {
      box: { name: "sea chest", aliases: ["chest", "box"], description: "A tarred sea chest lashed shut with a knot gone hard as iron." },
      opener: { name: "marlinspike", aliases: ["spike"], description: "A tapered iron spike for working stubborn knots." },
      openText: "The spike teases the knot apart and the lid swings up.",
    },
    key: { name: "hatch key", aliases: ["key", "iron key"], description: "A heavy iron key, green with salt." },
    cabinet: { name: "pigeonhole rack", aliases: ["pigeonholes", "pigeonhole", "holes"], description: "A rack of little shuttered pigeonholes for signal flags, numbered 1 to 99.", slot: "pigeonhole" },
    exit: {
      name: "iron hatch",
      aliases: ["hatch", "trapdoor", "trap door", "door", "exit", "way out"],
      description: "A round iron hatch set into the floor, with a lock sunk into its rim.",
    },
    fixtures: [
      { id: "cot", name: "cot", aliases: ["bed", "bunk", "mattress", "blanket"], pointer: "where the keeper slept", description: "A narrow cot with a wool blanket and a flat pillow.", hides: ["under", "inside", "on"] },
      { id: "table", name: "chart table", aliases: ["table", "desk", "chart"], pointer: "where the coast is pinned flat", description: "A chart table with a map of the coast pinned flat.", hides: ["under", "on", "inside"] },
      { id: "stove", name: "stove", aliases: ["iron stove", "oven", "kettle"], pointer: "where the kettle sits", description: "A pot-bellied stove with a dented kettle on top.", hides: ["inside", "behind", "on"] },
      { id: "locker", name: "oilskin rack", aliases: ["rack", "oilskins", "coats", "coat"], pointer: "where the wet coats hang", description: "A rack of yellow oilskins, still damp at the hems.", hides: ["behind", "inside"] },
      { id: "porthole", name: "porthole", aliases: ["window"], pointer: "the round eye on the sea", description: "A porthole crusted with salt. The horizon is a single grey line.", hides: ["on"] },
      { id: "barrel", name: "water barrel", aliases: ["barrel", "cask"], pointer: "where the fresh water is kept", description: "A water barrel with a wooden lid.", hides: ["behind", "inside", "under"] },
      { id: "coil", name: "rope coil", aliases: ["rope", "coil", "ropes"], pointer: "where the tarred line sleeps", description: "A heap of tarred rope coiled by someone who knew how.", hides: ["under", "inside"] },
      { id: "calendar", name: "tide calendar", aliases: ["calendar", "tides", "tide table"], pointer: "where the tides are counted", description: "A tide calendar, its last page never turned.", hides: ["behind"] },
    ],
    motifs: [
      { fixture: "table", noun: "pin", plural: "red pins", sentence: "{n} red pins mark the chart." },
      { fixture: "locker", noun: "oilskin", plural: "pairs of boots", sentence: "Under the oilskins stand {n} pairs of boots." },
      { fixture: "porthole", noun: "gull", plural: "gulls", sentence: "Outside, {n} gulls sit on the ledge." },
      { fixture: "barrel", noun: "hoop", plural: "iron hoops", sentence: "{n} iron hoops bind the barrel." },
      { fixture: "coil", noun: "knot", plural: "knots", sentence: "{n} knots are tied along the loose end." },
      { fixture: "stove", noun: "mug", plural: "tin mugs", sentence: "{n} tin mugs hang beside it." },
    ],
    tool: {
      base: { name: "signal lamp", aliases: ["lamp", "lantern", "torch"], description: "A hand signal lamp. Its wick is good but the front is bare, the glass missing." },
      part: { name: "blue filter", aliases: ["filter", "blue glass", "glass"], description: "A square of very dark blue glass with a brass edge, made to slot into something." },
      result: { name: "filtered lamp", aliases: ["lamp", "lantern", "signal lamp", "blue lamp", "blue light"], description: "The signal lamp with the dark blue glass in place. Its light makes some things glow that should not." },
      joinText: "The blue glass slides into the front of the signal lamp. You strike a light, and the room goes the colour of deep water.",
      useText: "You play the blue light over the {target}.",
    },
    canvases: ["calendar", "table", "barrel", "stove", "cot"],
    ambience: ["The sea booms against the rock.", "Wind finds a gap and whistles through it.", "Somewhere above, machinery creaks."],
  },
  {
    id: "glasshouse",
    title: "The Night Glasshouse",
    intro: [
      "You open your eyes to leaves. A Victorian glasshouse at night, the panes fogged white, the air warm and heavy as soup.",
      "The garden door is wound shut with a thick green vine, and the vine disappears into a wooden lock. Someone has been gardening with intent.",
    ],
    escapeText: [
      "The vine shivers and unwinds in long loops, as if relieved. The garden door drifts open and the night air pours in, sharp and clean.",
      "Behind you, one flower that was closed all evening opens.",
    ],
    strongbox: {
      box: { name: "specimen case", aliases: ["case", "box"], description: "A specimen case bound round and round with waxed twine." },
      opener: { name: "pruning knife", aliases: ["knife", "blade"], description: "A hooked knife, still sharp." },
      openText: "The twine parts with a snap and the case falls open.",
    },
    key: { name: "garden key", aliases: ["key", "green key"], description: "A key furred with verdigris, shaped like a leaf." },
    cabinet: { name: "crate stack", aliases: ["stack", "crates", "crate"], description: "Stacked crates of sleeping bulbs, numbered 1 to 99.", slot: "crate" },
    exit: {
      name: "garden door",
      aliases: ["door", "vine", "mechanism", "exit", "way out"],
      description: "A glass door held fast by a living vine. The vine feeds into a wooden lock.",
    },
    fixtures: [
      { id: "bench", name: "potting bench", aliases: ["bench", "table"], pointer: "where seedlings are potted", description: "A potting bench black with old soil.", hides: ["under", "on", "inside"] },
      { id: "fern", name: "giant fern", aliases: ["fern", "fronds", "plant"], pointer: "the green giant", description: "A fern taller than you, its fronds drooping to the floor.", hides: ["behind", "under"] },
      { id: "pond", name: "lily pond", aliases: ["pond", "water", "lilies", "lily pads"], pointer: "where the lilies float", description: "A round stone pond, the water dark and still.", hides: ["inside", "under"] },
      { id: "statue", name: "stone statue", aliases: ["statue", "figure"], pointer: "the gardener who never moves", description: "A moss-bearded stone gardener leaning on a spade.", hides: ["behind", "under", "on"] },
      { id: "urn", name: "clay urn", aliases: ["urn", "pot", "jar"], pointer: "the great cracked vessel", description: "A great clay urn, cracked down one side.", hides: ["inside", "behind", "under"] },
      { id: "trellis", name: "rose trellis", aliases: ["trellis", "roses", "lattice"], pointer: "where the roses climb", description: "A trellis heavy with night roses.", hides: ["behind", "on"] },
      { id: "floor", name: "iron grating", aliases: ["grating", "floor", "grate"], pointer: "the iron you walk on", description: "An iron grating over the heating pipes. One section sits loose.", hides: ["under"] },
      { id: "labels", name: "seed rack", aliases: ["rack", "seeds", "drawers", "packets"], pointer: "where next spring is filed", description: "A rack of seed packets in neat alphabetical order.", hides: ["behind", "inside"] },
    ],
    motifs: [
      { fixture: "bench", noun: "trowel", plural: "trowels", sentence: "{n} trowels are stuck upright in a tray." },
      { fixture: "pond", noun: "fish", plural: "goldfish", sentence: "{n} goldfish turn slowly in the deep end." },
      { fixture: "trellis", noun: "rose", plural: "white blooms", sentence: "{n} white blooms stand out among the red." },
      { fixture: "statue", noun: "snail", plural: "snails", sentence: "{n} snails are climbing the stone." },
      { fixture: "labels", noun: "packet", plural: "torn packets", sentence: "{n} torn packets have spilled." },
      { fixture: "urn", noun: "crack", plural: "painted bands", sentence: "{n} painted bands ring the neck." },
    ],
    tool: {
      base: { name: "garden lantern", aliases: ["lantern", "lamp", "torch"], description: "A tin garden lantern with a candle in it and one side open where a pane has gone." },
      part: { name: "purple pane", aliases: ["pane", "purple glass", "glass"], description: "A small pane of thick purple glass, cut to fit a frame." },
      result: { name: "purple lantern", aliases: ["lantern", "lamp", "purple light", "garden lantern"], description: "The garden lantern, its missing side filled with purple glass. Moths are very interested." },
      joinText: "The pane drops into the lantern's empty side. Candlelight comes through it bruised and purple, and pale things begin to glow.",
      useText: "You bring the purple light up to the {target}.",
    },
    canvases: ["bench", "statue", "urn", "pond", "fern"],
    ambience: ["Water drips from a high pane.", "Something small rustles among the leaves.", "The heating pipes knock twice."],
  },
  {
    id: "observatory",
    title: "The Silent Observatory",
    intro: [
      "You surface on a cold marble floor beneath a copper dome. The great telescope points at a closed shutter, and frost has begun to grow on the brass.",
      "The stair door is sealed, its lock waiting in a polished housing, patient as anything.",
    ],
    escapeText: [
      "Something in the housing gives way and the dome groans open above you, spilling starlight. The stair door slides aside.",
      "You take one last look up before you go down.",
    ],
    strongbox: {
      box: { name: "walnut case", aliases: ["case", "box"], description: "A walnut instrument case with no keyhole, only a pinprick beside the catch." },
      opener: { name: "brass stylus", aliases: ["stylus", "needle"], description: "A fine brass point in a wooden grip." },
      openText: "The stylus finds the hidden catch and the case sighs open.",
    },
    key: { name: "stair key", aliases: ["key", "steel key"], description: "A slim steel key stamped with a crescent." },
    cabinet: { name: "lens chest", aliases: ["drawers", "drawer"], description: "A chest of shallow lens drawers, numbered 1 to 99.", slot: "drawer" },
    exit: {
      name: "stair door",
      aliases: ["door", "drums", "dials", "housing", "exit", "way out"],
      description: "A sealed steel door with a polished lock housing beside it.",
    },
    fixtures: [
      { id: "telescope", name: "telescope", aliases: ["scope", "eyepiece", "lens barrel"], pointer: "the long brass eye", description: "A brass telescope as long as a rowing boat, on a cast iron mount.", hides: ["under", "behind", "inside"] },
      { id: "desk", name: "logging desk", aliases: ["desk", "table"], pointer: "where the night is written down", description: "A sloped desk where observations are written up.", hides: ["under", "inside", "on"] },
      { id: "globe", name: "celestial globe", aliases: ["globe", "sphere"], pointer: "the heavens you can turn", description: "A celestial globe in a wooden cradle.", hides: ["under", "inside", "behind"] },
      { id: "chart", name: "star chart", aliases: ["chart", "map", "tapestry"], pointer: "the sky hung on a rail", description: "A star chart the size of a bedsheet, hung from a rail.", hides: ["behind"] },
      { id: "ladder", name: "rolling ladder", aliases: ["ladder", "steps"], pointer: "the steps on a track", description: "A rolling ladder on a curved track.", hides: ["under", "behind", "on"] },
      { id: "cabinet", name: "plate rack", aliases: ["rack", "plates", "photographic plates"], pointer: "where the glass pictures sleep", description: "A wooden rack of glass photographic plates.", hides: ["behind", "inside"] },
      { id: "stool", name: "observer's stool", aliases: ["stool", "seat", "cushion"], pointer: "where the watcher sits", description: "A tall stool with a horsehair cushion.", hides: ["under"] },
      { id: "orrery", name: "orrery", aliases: ["planets", "model"], pointer: "where small planets wait", description: "A clockwork model of the planets, frozen mid-orbit.", hides: ["under", "inside"] },
    ],
    motifs: [
      { fixture: "desk", noun: "pencil", plural: "sharpened pencils", sentence: "{n} sharpened pencils lie in the groove." },
      { fixture: "orrery", noun: "planet", plural: "ivory moons", sentence: "{n} ivory moons hang from their wires." },
      { fixture: "ladder", noun: "rung", plural: "brass rungs", sentence: "Counting upward, there are {n} brass rungs." },
      { fixture: "cabinet", noun: "plate", plural: "cracked plates", sentence: "{n} cracked plates have been set apart." },
      { fixture: "telescope", noun: "bolt", plural: "great bolts", sentence: "{n} great bolts fix the mount to the floor." },
      { fixture: "globe", noun: "stud", plural: "silver studs", sentence: "{n} silver studs mark the brightest stars." },
    ],
    tool: {
      base: { name: "hand lamp", aliases: ["lamp", "lantern", "torch"], description: "An observer's hand lamp, with a slot in front where a coloured glass should sit." },
      part: { name: "violet filter", aliases: ["filter", "violet glass", "glass"], description: "A violet glass disc in a brass collar, from some optical kit." },
      result: { name: "violet lamp", aliases: ["lamp", "lantern", "hand lamp", "violet light"], description: "The hand lamp with the violet filter fitted. Its glow is faint and peculiar." },
      joinText: "The filter slides into the lamp's slot. The light turns a thin violet, and the frost on your sleeve begins to shine.",
      useText: "You sweep the violet glow across the {target}.",
    },
    canvases: ["chart", "desk", "globe", "telescope", "orrery"],
    ambience: ["The dome creaks as it cools.", "A single tick comes from the orrery, then nothing.", "Your breath hangs in the air."],
  },
];
