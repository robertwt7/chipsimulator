import { describeCurrent, relativeCurrent, VDD } from '../engine/fet';
import type { RangeControl, ToggleControl } from '../engine/types';

/** The gate-voltage slider and its self-switching toggle, shared by every transistor view. P-type devices turn on with a negative voltage. */
export function gateControl(path: string, supply = VDD, negative = false) {
  let live = VDD;
  const volts: RangeControl = {
    id: 'vg', kind: 'range', label: 'Gate voltage', min: 0, max: VDD, step: 0.01, value: VDD,
    format: (v) => `${negative && v ? '−' : ''}${((v * supply) / VDD).toFixed(supply > 3 ? 1 : 2)} V`,
    set: (v) => {
      volts.value = v;
      pulse.value = false;
    },
    readout: () => describeCurrent(live, path),
  };
  const pulse: ToggleControl = { id: 'pulse', kind: 'toggle', label: 'Switch by itself', value: false, set: (v) => (pulse.value = v) };
  return {
    controls: [volts, pulse],
    /** Eases toward the set voltage. Returns gate charge and relative current, both 0..1. */
    step(dt: number, time: number) {
      const want = pulse.value ? (Math.sin(time * 1.8) > 0 ? VDD : 0) : volts.value;
      live += (want - live) * Math.min(1, dt * 8);
      return { charge: live / VDD, current: relativeCurrent(live) };
    },
  };
}
