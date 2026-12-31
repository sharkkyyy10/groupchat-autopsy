type Child = Node | string | number | null | undefined | false;
type Props = Record<string, unknown>;

/** Creates an element. `on*` props become listeners, everything else an attribute; text is never parsed as HTML. */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Props = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith("on") && typeof value === "function")
      el.addEventListener(key.slice(2).toLowerCase(), value as EventListener);
    else el.setAttribute(key, value === true ? "" : String(value));
  }
  append(el, children);
  return el;
}

export function append(el: Element, children: Child[]): void {
  for (const child of children)
    if (child !== null && child !== undefined && child !== false)
      el.append(child instanceof Node ? child : String(child));
}

/** Replaces the content of `el`. */
export function fill(el: Element, ...children: Child[]): void {
  el.replaceChildren();
  append(el, children);
}

/** A button that copies text and says so. When the browser refuses, `field` is selected to copy by hand. */
export function copyButton(
  label: string,
  copied: string,
  field: HTMLInputElement | HTMLTextAreaElement,
  props: Props = {},
): HTMLButtonElement {
  const button = h("button", { type: "button", ...props }, label);
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(field.value);
    } catch {
      field.focus();
      field.select();
      return;
    }
    button.textContent = copied;
    setTimeout(() => {
      button.textContent = label;
    }, 2000);
  });
  return button;
}

export const link = (href: string, text: string): HTMLAnchorElement => h("a", { href }, text);
