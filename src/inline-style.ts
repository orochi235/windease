/** Restore declarations through CSSOM, which also works under strict CSP. */
export function restoreInlineStyle(el: HTMLElement, original: string | null): void {
  if (original === null) el.removeAttribute('style');
  else el.style.cssText = original;
}
