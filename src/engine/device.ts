/**
 * True on phones and tablets, which get a lighter picture: one simple shader for everything, no shadows
 * and no glow around bright things. `?lite` turns it on anywhere and `?full` turns it off.
 */
export const LITE = (() => {
  if (typeof matchMedia === 'undefined' || typeof location === 'undefined') return false; // tests
  const q = new URLSearchParams(location.search);
  return q.has('lite') || (!q.has('full') && matchMedia('(pointer: coarse) and (hover: none)').matches);
})();
