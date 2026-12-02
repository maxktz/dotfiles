export interface ProtoSwitch {
  id: string;
  label: string;
  group?: string;
  values?: { id: string; label: string }[];
  range?: { min: number; max: number; step?: number; initial: number; unit?: string };
  when?: { option: string; values: string[] };
  /** Options only: the switch only shows or hides other rows of the dock. Never saved, never counted as a change. */
  view?: boolean;
  /** State switches only: dimmed under Before. */
  afterOnly?: boolean;
}
export interface ProtoPreset {
  id: string;
  name: string;
  values: Record<string, string>;
}
export interface Prototype {
  /** A switch's value, or 'before' | 'after' for the reserved id 'version'. */
  get(id: string): string;
  getDefault(id: string): string;
  subscribe(fn: () => void): () => void;
  destroy(): void;
}
export function createPrototype(config: {
  id: string;
  /** true: the prototype changes existing UI (adds the Before preset). false: something new. */
  before: boolean;
  /** The design being prototyped. */
  options?: ProtoSwitch[];
  /** What it is looked at in: fake data, scrolled, empty, loading. Never saved into a preset. */
  state?: ProtoSwitch[];
  /** Extra named combinations of options, only when the user asked for one. */
  presets?: ProtoPreset[];
}): Prototype;
