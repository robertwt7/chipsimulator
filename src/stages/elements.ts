/** Every element drawn as an atom, with one colour and size used everywhere. */
export interface Element {
  name: string;
  z: number;
  color: string;
  /** Drawn radius, nm. Smaller than the real atom, so the pattern behind stays visible. */
  r: number;
}

export const ELEMENTS = {
  H: { name: 'Hydrogen', z: 1, color: '#f4f7ff', r: 0.05 },
  B: { name: 'Boron', z: 5, color: '#ff7ad0', r: 0.1 },
  C: { name: 'Carbon', z: 6, color: '#6b7078', r: 0.08 },
  N: { name: 'Nitrogen', z: 7, color: '#6a70e6', r: 0.08 },
  O: { name: 'Oxygen', z: 8, color: '#ff6b5e', r: 0.085 },
  Al: { name: 'Aluminium', z: 13, color: '#cdd6e0', r: 0.12 },
  Si: { name: 'Silicon', z: 14, color: '#8fb8ff', r: 0.11 },
  P: { name: 'Phosphorus', z: 15, color: '#ff8a2a', r: 0.13 },
  Ti: { name: 'Titanium', z: 22, color: '#c9a5e8', r: 0.115 },
  Co: { name: 'Cobalt', z: 27, color: '#5f9be0', r: 0.12 },
  Ni: { name: 'Nickel', z: 28, color: '#a9b98c', r: 0.12 },
  Cu: { name: 'Copper', z: 29, color: '#f0894a', r: 0.125 },
  Ge: { name: 'Germanium', z: 32, color: '#58d8b0', r: 0.115 },
  As: { name: 'Arsenic', z: 33, color: '#ff8a2a', r: 0.13 },
  Mo: { name: 'Molybdenum', z: 42, color: '#b9c3d6', r: 0.125 },
  Ru: { name: 'Ruthenium', z: 44, color: '#e3b25c', r: 0.125 },
  Hf: { name: 'Hafnium', z: 72, color: '#ffd05c', r: 0.145 },
  Ta: { name: 'Tantalum', z: 73, color: '#8aa0b4', r: 0.13 },
  W: { name: 'Tungsten', z: 74, color: '#c4ccd8', r: 0.13 },
} satisfies Record<string, Element>;
export type Sym = keyof typeof ELEMENTS;
