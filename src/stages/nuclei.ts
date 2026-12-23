import { ELEMENTS, type Sym } from './elements';

/** The nuclei found in a chip: the commonest kind of each element, and all three of silicon. */
export interface Nucleus {
  sym: Sym;
  name: string;
  /** Protons. */
  z: number;
  /** Protons and neutrons. */
  a: number;
  /** Share of the natural element, from NIST. */
  share: number;
  job: string;
}
const n = (sym: Sym, a: number, share: number, job: string): Nucleus => ({ sym, name: ELEMENTS[sym].name, z: ELEMENTS[sym].z, a, share, job });

export const NUCLEI: Nucleus[] = [
  n('H', 1, 0.9999, 'Ties up loose bonds where glass meets silicon.'),
  n('B', 11, 0.801, 'Makes silicon short of electrons.'),
  n('C', 12, 0.989, 'Found in the insulator between fine wires.'),
  n('N', 14, 0.996, 'Part of the tough films that protect a chip and line its gates.'),
  n('O', 16, 0.998, 'Two of these and one silicon make glass.'),
  n('Al', 27, 1, 'The wires of older chips.'),
  n('Si', 28, 0.922, 'The chip itself.'),
  n('Si', 29, 0.047, 'Silicon with a neutron more. It behaves like a tiny magnet, which upsets quantum chips, so they use silicon with this kind removed.'),
  n('Si', 30, 0.031, 'Silicon with two neutrons more. In a chip it makes no difference.'),
  n('P', 31, 1, 'Gives silicon spare electrons.'),
  n('Ti', 48, 0.737, 'With nitrogen, it lines contacts and gates.'),
  n('Co', 59, 1, 'Some contacts and the lining of copper wires.'),
  n('Ni', 58, 0.681, 'With silicon, it makes a good contact to a transistor.'),
  n('Cu', 63, 0.692, 'The wires of newer chips.'),
  n('Ge', 74, 0.365, 'Mixed into silicon to squeeze it, so that current flows more easily.'),
  n('As', 75, 1, 'Gives silicon spare electrons, and stays put better than phosphorus.'),
  n('Mo', 98, 0.244, 'With silicon, it makes the mirrors that print the finest chips.'),
  n('Ru', 102, 0.316, 'The thin lid over those mirrors.'),
  n('Hf', 180, 0.351, 'With oxygen, it insulates the gates of newer transistors.'),
  n('Ta', 181, 0.9999, 'Keeps copper from leaking into the glass around it.'),
  n('W', 184, 0.306, 'Fills the contacts down to the transistors.'),
];

/** fm. Nuclei all have about the same density, so size follows the cube root of the count. */
export const nucleusRadius = (a: number) => 1.2 * Math.cbrt(a);
