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
    name: "Ivory Scallop",
    tagline: "Warm bone & toasted sand",
    swatch: "#d5bdaf",
    accent: "#9c7e6d",
  },
  {
    id: "clam",
    name: "Smoked Pearl",
    tagline: "Cool slate bivalve",
    swatch: "#94a3b8",
    accent: "#475569",
  },
  {
    id: "conch",
    name: "Terracotta Conch",
    tagline: "Sunset coral spire",
    swatch: "#d96b43",
    accent: "#8c3b22",
  },
  {
    id: "nautilus",
    name: "Bronze Nautilus",
    tagline: "Burnished espresso spiral",
    swatch: "#b0804b",
    accent: "#5c3d20",
  },
  {
    id: "cowrie",
    name: "Deep Jade",
    tagline: "Glossy sea-petrol cowrie",
    swatch: "#3d8b7d",
    accent: "#1b433c",
  },
  {
    id: "oyster",
    name: "Obsidian Oyster",
    tagline: "Charcoal mother-of-pearl",
    swatch: "#27272a",
    accent: "#71717a",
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
  { id: "bucket", name: "Rave Bucket", swatch: "#18181f" },
  { id: "crown", name: "Spiked Crown", swatch: "#ffb703" },
  { id: "beanie", name: "Street Beanie", swatch: "#2b2b38" },
  { id: "cap", name: "Snapback", swatch: "#ff2a55" },
  { id: "sailor", name: "Bandana", swatch: "#d90429" },
  { id: "wizard", name: "Cyber Hood", swatch: "#3b0764" },
];

export const GLASSES_OPTIONS: WardrobeOption<GlassesId>[] = [
  { id: "none", name: "None", swatch: "#f0f0f0" },
  { id: "shades", name: "Rave Shades", swatch: "#0f1018" },
  { id: "round", name: "Cyber Visor", swatch: "#00f5d4" },
  { id: "heart", name: "Heart Frames", swatch: "#ff5d8f" },
  { id: "star", name: "Star Shades", swatch: "#ffd43b" },
  { id: "pixel", name: "Pixel Shades", swatch: "#1a1a1a" },
  { id: "monocle", name: "Monocle", swatch: "#f4a261" },
];

export const SHIRT_OPTIONS: WardrobeOption<ShirtId>[] = [
  { id: "none", name: "None", swatch: "#f0f0f0" },
  { id: "hawaiian", name: "Neon Festival", swatch: "#141422" },
  { id: "hoodie", name: "Street Hoodie", swatch: "#1c1c26" },
  { id: "striped", name: "Rave Jersey", swatch: "#00f5d4" },
  { id: "tuxedo", name: "Blazer + Chain", swatch: "#16161e" },
  { id: "bib", name: "Biker Vest", swatch: "#1e1b24" },
  { id: "sweater", name: "Flame Bomber", swatch: "#ff5400" },
];

export const PANTS_OPTIONS: WardrobeOption<PantsId>[] = [
  { id: "none", name: "None", swatch: "#f0f0f0" },
  { id: "shorts", name: "Street Shorts", swatch: "#1c1c28" },
  { id: "jeans", name: "Ripped Denim", swatch: "#1e293b" },
  { id: "skirt", name: "Punk Skirt", swatch: "#9b002c" },
  { id: "joggers", name: "Tech Joggers", swatch: "#16161e" },
  { id: "tutu", name: "Rave Skirt", swatch: "#5b21b6" },
  { id: "cargo", name: "Tactical Cargo", swatch: "#364133" },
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
