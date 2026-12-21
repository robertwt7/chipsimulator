/** Keeps a number and its unit on one line. */
const glue = (s: string) => s.replace(/(\d) (nm|µm|mm|cm|km|pm|m|V|GHz|kHz)(?![a-z])/g, '$1\u00a0$2');

type Child = Node | string | null | false | undefined;

/** Tiny element builder. Strings become text nodes, never HTML. */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Record<string, unknown> = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v as EventListener);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  el.append(...children.filter((c): c is Node | string => !!c).map((c) => (typeof c === 'string' ? glue(c) : c)));
  return el;
}
