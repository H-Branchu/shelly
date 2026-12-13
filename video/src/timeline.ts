import type { ComponentType } from "react";
import { S01 } from "./scenes/S01";
import { S02 } from "./scenes/S02";
import { S03 } from "./scenes/S03";
import { S04 } from "./scenes/S04";
import { S05 } from "./scenes/S05";
import { S06 } from "./scenes/S06";
import { S07 } from "./scenes/S07";
import { S08 } from "./scenes/S08";
import { S09 } from "./scenes/S09";
import { S10 } from "./scenes/S10";
import { S11 } from "./scenes/S11";
import { S12, S13 } from "./scenes/S12";

export type SceneProps = { t: number; d: number };
type SceneDef = { id: string; len: number; Comp: ComponentType<SceneProps> };

/** Scene lengths in seconds: the voice line for each, plus room to breathe. */
const DEFS: SceneDef[] = [
  { id: "s01", len: 14, Comp: S01 },
  { id: "s02", len: 11, Comp: S02 },
  { id: "s03", len: 10.5, Comp: S03 },
  { id: "s04", len: 11.5, Comp: S04 },
  { id: "s05", len: 10.5, Comp: S05 },
  { id: "s06", len: 22.5, Comp: S06 },
  { id: "s07", len: 15, Comp: S07 },
  { id: "s08", len: 14, Comp: S08 },
  { id: "s09", len: 14.5, Comp: S09 },
  { id: "s10", len: 18, Comp: S10 },
  { id: "s11", len: 12.5, Comp: S11 },
  { id: "s12", len: 9.6, Comp: S12 },
  { id: "s13", len: 8, Comp: S13 },
];

export const SCENES = DEFS.reduce<(SceneDef & { start: number; end: number })[]>((all, s) => {
  const start = all.length ? all[all.length - 1].end : 0;
  return [...all, { ...s, start, end: start + s.len }];
}, []);

export const TOTAL = SCENES[SCENES.length - 1].end;
/** The voice starts this long after its scene does. */
export const VOICE_LEAD = 0.6;
