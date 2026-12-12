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

export interface WardrobeSelection {
  hat: HatId;
  glasses: GlassesId;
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
  description: string;
}

export const SHELLY_STATES: ShellyStateMeta[] = [
  { id: "idle", name: "Idle", description: "Happy bouncy vibe" },
  { id: "sunburnt", name: "Sunburnt", description: "Angry & crispy red" },
  { id: "sleepy", name: "Sleepy", description: "Droopy & Zzzs" },
  { id: "sad", name: "Sad", description: "Tearful & droopy" },
  { id: "dry", name: "Thirsty / Dry", description: "Parched & cracked" },
  { id: "fat", name: "Too Full", description: "Plump & stuffed" },
  { id: "low_health", name: "Low Health", description: "Collapsed on ground" },
  { id: "drunk", name: "Drunk", description: "Tipsy & hiccuping" },
  { id: "hyper", name: "Hyper Wings", description: "Energy drink wings & turbo bounce" },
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
  description: string;
  nextState?: ShellyBaseState;
  durationMs: number;
}

export const SHELLY_ACTIONS: ShellyActionMeta[] = [
  {
    id: "get_burnt",
    name: "Get Burnt by Sun",
    description: "Sunbeam blasts → Sunburnt",
    nextState: "sunburnt",
    durationMs: 1800,
  },
  {
    id: "become_sleepy",
    name: "Become Sleepy",
    description: "Big yawn & stretch → Sleepy",
    nextState: "sleepy",
    durationMs: 1900,
  },
  {
    id: "drink_water",
    name: "Drink Water",
    description: "Refreshing gulp → Idle",
    nextState: "idle",
    durationMs: 1800,
  },
  {
    id: "eat_food",
    name: "Eat Food",
    description: "Chomp chomp → Too Full",
    nextState: "fat",
    durationMs: 1850,
  },
  {
    id: "burp",
    name: "Mega Burp",
    description: "Too many snacks → BURP!",
    nextState: "fat",
    durationMs: 1850,
  },
  {
    id: "get_dizzy",
    name: "Get Dizzy",
    description: "Wobbly spin + orbiting stars",
    nextState: "idle",
    durationMs: 1900,
  },
  {
    id: "drink_potion",
    name: "Drink Magic Potion",
    description: "Bubbly elixir → Drunk",
    nextState: "drunk",
    durationMs: 2000,
  },
  {
    id: "energy_boost",
    name: "Energy Wings",
    description: "Wings activated → Hyper",
    nextState: "hyper",
    durationMs: 1900,
  },
];
