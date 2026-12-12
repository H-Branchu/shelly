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

export type ShellyBaseState =
  | "idle"
  | "sunburnt"
  | "sleepy"
  | "sad"
  | "dry"
  | "fat"
  | "low_health";

export type ShellyActionAnimation =
  | "get_burnt"
  | "become_sleepy"
  | "drink_water"
  | "eat_food"
  | "get_dizzy";

export type ShellyDeathAnimation =
  | "ufo"
  | "glitch"
  | "ascend"
  | "crumble";
