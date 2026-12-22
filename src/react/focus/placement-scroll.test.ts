import { expect, it } from 'vitest';
import { placementScroll } from './placement-scroll.js';

it('reads both the scroll and the sticky correction of the placement slot', () => {
  const shell = document.createElement('div');
  const scroller = shell.appendChild(document.createElement('div'));
  const slot = scroller.appendChild(document.createElement('div'));
  slot.style.cssText = 'position: sticky; top: 0';
  scroller.scrollTop = 40;
  document.body.append(shell);
  try {
    expect(placementScroll(slot, shell)).toEqual({ x: 0, y: 40, sticky: { x: 0, y: 1 } });
  } finally {
    shell.remove();
  }
});

it('ignores an intermediate scroller escaped by an absolute placement wrapper', () => {
  const shell = document.createElement('div');
  const scroller = shell.appendChild(document.createElement('div'));
  const wrapper = scroller.appendChild(document.createElement('div'));
  const slot = wrapper.appendChild(document.createElement('div'));
  shell.style.position = 'relative';
  scroller.style.overflow = 'auto';
  wrapper.style.position = 'absolute';
  slot.style.position = 'relative';
  scroller.scrollTop = 40;
  document.body.append(shell);
  try {
    expect(placementScroll(slot, shell)).toEqual({ x: 0, y: 0 });
    scroller.style.position = 'relative';
    expect(placementScroll(slot, shell)).toEqual({ x: 0, y: 40 });
  } finally {
    shell.remove();
  }
});

it('maps a sticky local axis into screen axes through a rotated scroller', () => {
  const shell = document.createElement('div');
  const scroller = shell.appendChild(document.createElement('div'));
  const slot = scroller.appendChild(document.createElement('div'));
  slot.style.cssText = 'position: sticky; top: 0';
  scroller.style.rotate = '90deg';
  scroller.scrollTop = 40;
  document.body.append(shell);
  try {
    const { x, y, sticky } = placementScroll(slot, shell);
    expect(x).toBeCloseTo(-40);
    expect(y).toBeCloseTo(0);
    expect(sticky).toEqual({ x: expect.closeTo(-1), y: expect.closeTo(0) });
  } finally {
    shell.remove();
  }
});
