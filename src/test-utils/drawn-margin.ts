/**
 * The margin the cascade gives `el` on one side. jsdom may leave a `var()` in a computed value, so
 * a generated overflow margin is read through the variable that carries it.
 */
export function drawnMargin(el: HTMLElement, side: 'left' | 'top'): string {
  const value = getComputedStyle(el).getPropertyValue(`margin-${side}`);
  const variable = /^var\((--[\w-]+)\)$/.exec(value)?.[1];
  return variable ? el.style.getPropertyValue(variable) : value;
}
