// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { flowInline } from './flowSeams.js';

it('uses the inline role of the children of a boxless positioned pane', () => {
  const pane = document.body.appendChild(document.createElement('div'));
  pane.style.display = 'contents';
  pane.style.position = 'absolute';
  pane.appendChild(document.createElement('span')).style.display = 'inline';
  try {
    expect(flowInline(pane, getComputedStyle(pane))).toBe(true);
  } finally {
    pane.remove();
  }
});
