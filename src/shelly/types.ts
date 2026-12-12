export type TimeOfDay = "morning" | "day" | "sunset" | "night";

export interface TimeOfDayMeta {
  id: TimeOfDay;
  name: string;
  emoji: string;
}

export const TIME_OF_DAY_OPTIONS: TimeOfDayMeta[] = [
  { id: "morning", name: "Morning", emoji: "🌅" },
  { id: "day", name: "Midday", emoji: "☀️" },
  { id: "sunset", name: "Sunset", emoji: "🌇" },
  { id: "night", name: "Night", emoji: "🌙" },
];

export interface BackgroundDecorations {
  ship: boolean;
  festivalGate: boolean;
  townSign: boolean;
}

export type ShellSkinId =
  | "scallop"
  | "clam"
  | "conch"
  | "nautilus"
  | "cowrie"
  | "oyster";

export interface ShellSkinMeta {
  id: ShellSkinId;
  name: string;
  tagline: string;
  swatch: string;
  accent: string;
}

export const SHELL_SKINS: ShellSkinMeta[] = [
  {
    id: "scallop",
    name: "Scallop",
    tagline: "Classic pastel peach fan",
    swatch: "#ffb399",
    accent: "#ff8c6b",
  },
  {
    id: "clam",
    name: "Clam",
    tagline: "Plump lavender bivalve",
    swatch: "#cbb4ff",
    accent: "#9f7aea",
  },
  {
    id: "conch",
    name: "Conch",
    tagline: "Spiky tropical coral",
    swatch: "#ff9eb5",
    accent: "#f46b8e",
  },
  {
    id: "nautilus",
    name: "Nautilus",
    tagline: "Striped caramel spiral",
    swatch: "#f6d6a8",
    accent: "#c97a40",
  },
  {
    id: "cowrie",
    name: "Cowrie",
    tagline: "Glossy spotted mint",
    swatch: "#a8ebd0",
    accent: "#4cc49c",
  },
  {
    id: "oyster",
    name: "Oyster",
    tagline: "Ruffled pearl-blue",
    swatch: "#b8dcff",
    accent: "#6ea8e5",
  },
];

export type HatId =
  | "none"
  | "bucket"
  | "crown"
  | "beanie"
  | "cap"
  | "sailor"
  | "wizard";

export type GlassesId =
  | "none"
  | "shades"
  | "round"
  | "heart"
  | "star"
  | "pixel"
  | "monocle";

export type ShirtId =
  | "none"
  | "hawaiian"
  | "hoodie"
  | "striped"
  | "tuxedo"
  | "bib"
  | "sweater";

export type PantsId =
  | "none"
  | "shorts"
  | "jeans"
  | "skirt"
  | "joggers"
  | "tutu"
  | "cargo";

export interface WardrobeSelection {
  hat: HatId;
  glasses: GlassesId;
  shirt: ShirtId;
  pants: PantsId;
}

export interface WardrobeOption<T extends string> {
  id: T;
  name: string;
  swatch: string;
}

export const HAT_OPTIONS: WardrobeOption<HatId>[] = [
  { id: "none", name: "None", swatch: "#f0f0f0" },
  { id: "bucket", name: "Bucket Hat", swatch: "#ffe066" },
  { id: "crown", name: "Royal Crown", swatch: "#ffca3a" },
  { id: "beanie", name: "Cozy Beanie", swatch: "#ff6b6b" },
  { id: "cap", name: "Cool Cap", swatch: "#4dabf7" },
  { id: "sailor", name: "Sailor Hat", swatch: "#edf2ff" },
  { id: "wizard", name: "Wizard Hat", swatch: "#5f3dc4" },
];

export const GLASSES_OPTIONS: WardrobeOption<GlassesId>[] = [
  { id: "none", name: "None", swatch: "#f0f0f0" },
  { id: "shades", name: "Beach Shades", swatch: "#2b2d42" },
  { id: "round", name: "Round Specs", swatch: "#e9c46a" },
  { id: "heart", name: "Heart Frames", swatch: "#ff5d8f" },
  { id: "star", name: "Star Shades", swatch: "#ffd43b" },
  { id: "pixel", name: "Pixel Shades", swatch: "#1a1a1a" },
  { id: "monocle", name: "Monocle", swatch: "#f4a261" },
];

export const SHIRT_OPTIONS: WardrobeOption<ShirtId>[] = [
  { id: "none", name: "None", swatch: "#f0f0f0" },
  { id: "hawaiian", name: "Hawaiian", swatch: "#2ec4b6" },
  { id: "hoodie", name: "Hoodie", swatch: "#b197fc" },
  { id: "striped", name: "Sailor Tee", swatch: "#364fc7" },
  { id: "tuxedo", name: "Tuxedo", swatch: "#212529" },
  { id: "bib", name: "Denim Bib", swatch: "#4c6ef5" },
  { id: "sweater", name: "Knit Sweater", swatch: "#f08c00" },
];

export const PANTS_OPTIONS: WardrobeOption<PantsId>[] = [
  { id: "none", name: "None", swatch: "#f0f0f0" },
  { id: "shorts", name: "Board Shorts", swatch: "#ff758f" },
  { id: "jeans", name: "Denim Jeans", swatch: "#3b5bdb" },
  { id: "skirt", name: "Pleated Skirt", swatch: "#faa2c1" },
  { id: "joggers", name: "Joggers", swatch: "#adb5bd" },
  { id: "tutu", name: "Ballet Tutu", swatch: "#d0bfff" },
  { id: "cargo", name: "Cargo Shorts", swatch: "#748ffc" },
];

export type ShellyBaseState =
  | "idle"
  | "sunburnt"
  | "sleepy"
  | "sad"
  | "dry"
  | "fat"
  | "low_health"
  | "drunk"
  | "hyper";

export interface ShellyStateMeta {
  id: ShellyBaseState;
  name: string;
  emoji: string;
  description: string;
}

export const SHELLY_STATES: ShellyStateMeta[] = [
  { id: "idle", name: "Idle", emoji: "😊", description: "Happy bouncy vibe" },
  { id: "sunburnt", name: "Sunburnt", emoji: "🥵", description: "Angry & crispy red" },
  { id: "sleepy", name: "Sleepy", emoji: "😴", description: "Droopy & Zzzs" },
  { id: "sad", name: "Sad", emoji: "😢", description: "Tearful & droopy" },
  { id: "dry", name: "Thirsty / Dry", emoji: "🏜️", description: "Parched & cracked" },
  { id: "fat", name: "Too Full", emoji: "🤰", description: "Plump & stuffed" },
  { id: "low_health", name: "Low Health", emoji: "🤕", description: "Collapsed on ground" },
  { id: "drunk", name: "Drunk", emoji: "🥴", description: "Tipsy & hiccuping" },
  { id: "hyper", name: "Hyper Wings", emoji: "⚡", description: "Energy drink wings & turbo bounce" },
];

export type ShellyActionAnimation =
  | "get_burnt"
  | "become_sleepy"
  | "drink_water"
  | "eat_food"
  | "burp"
  | "get_dizzy"
  | "drink_potion"
  | "energy_boost";

export interface ShellyActionMeta {
  id: ShellyActionAnimation;
  name: string;
  emoji: string;
  description: string;
  nextState?: ShellyBaseState;
  durationMs: number;
}

export const SHELLY_ACTIONS: ShellyActionMeta[] = [
  {
    id: "get_burnt",
    name: "Get Burnt by Sun",
    emoji: "☀️",
    description: "Sunbeam blasts → Sunburnt",
    nextState: "sunburnt",
    durationMs: 1800,
  },
  {
    id: "become_sleepy",
    name: "Become Sleepy",
    emoji: "🌙",
    description: "Big yawn & stretch → Sleepy",
    nextState: "sleepy",
    durationMs: 1900,
  },
  {
    id: "drink_water",
    name: "Drink Water",
    emoji: "💧",
    description: "Refreshing gulp → Idle",
    nextState: "idle",
    durationMs: 1800,
  },
  {
    id: "eat_food",
    name: "Eat Food",
    emoji: "🍔",
    description: "Chomp chomp → Too Full",
    nextState: "fat",
    durationMs: 1850,
  },
  {
    id: "burp",
    name: "Mega Burp",
    emoji: "🫧",
    description: "Too many snacks → BURP!",
    nextState: "fat",
    durationMs: 1850,
  },
  {
    id: "get_dizzy",
    name: "Get Dizzy",
    emoji: "💫",
    description: "Wobbly spin + orbiting stars",
    nextState: "idle",
    durationMs: 1900,
  },
  {
    id: "drink_potion",
    name: "Drink Magic Potion",
    emoji: "🧪",
    description: "Bubbly elixir → Drunk",
    nextState: "drunk",
    durationMs: 2000,
  },
  {
    id: "energy_boost",
    name: "Energy Wings",
    emoji: "⚡",
    description: "Wings activated → Hyper",
    nextState: "hyper",
    durationMs: 1900,
  },
];

export type ShellyDeathAnimation =
  | "ufo"
  | "glitch"
  | "ascend"
  | "crumble";

export interface ShellyDeathMeta {
  id: ShellyDeathAnimation;
  name: string;
  emoji: string;
  caption: string;
}

export const SHELLY_DEATHS: ShellyDeathMeta[] = [
  {
    id: "ufo",
    name: "UFO Abduction",
    emoji: "🛸",
    caption: "aight imma head out",
  },
  {
    id: "glitch",
    name: "Glitch / BSOD",
    emoji: "👾",
    caption: "shelly.exe stopped responding",
  },
  {
    id: "ascend",
    name: "Melted Puddle",
    emoji: "🫠",
    caption: "literally melted · too hot fr",
  },
  {
    id: "crumble",
    name: "Thanos Snap",
    emoji: "🫰",
    caption: "i don't feel so good...",
  },
];
