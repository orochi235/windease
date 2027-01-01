import { expect, it } from 'vitest';
import { placementScroll, placementSlot, stickyCorrection } from './placement-scroll.js';

it('reads both the scroll and the sticky correction of the placement slot', () => {
  const shell = document.createElement('div');
  const scroller = shell.appendChild(document.createElement('div'));
  const slot = scroller.appendChild(document.createElement('div'));
  slot.style.cssText = 'position: sticky; top: 0';
  scroller.scrollTop = 40;
  document.body.append(shell);
  try {
    slot.style.rotate = '90deg';
    const { x, y, sticky } = placementScroll(slot, shell);
    expect({ x, y }).toEqual({ x: 0, y: 40 });
    expect(stickyCorrection(sticky!, 20, 40)).toEqual({ x: 0, y: 40 });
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
    const { basis, sticky } = placementScroll(slot, shell);
    const projected = basis!.frame.toScreen({ x: 0, y: 0, z: 0, w: 0, h: 0 });
    expect(projected.x).toBeCloseTo(40);
    expect(projected.y).toBeCloseTo(0);
    expect(stickyCorrection(sticky!, -40, 20)).toEqual({
      x: expect.closeTo(-40),
      y: expect.closeTo(0),
    });
  } finally {
    shell.remove();
  }
});

it('keeps skewed movement along the unconstrained local axis', () => {
  const direction = { axis: 'y', matrix: { a: 1, b: 0.5, c: 0, d: 1 } } as const;
  // A 30px horizontal settle introduces a 15px screen Y component.
  expect(stickyCorrection(direction, 30, 35)).toEqual({ x: 0, y: 20 });
});

it('uses a slot only below the shell of the parent that placed it', () => {
  const host = document.createElement('div');
  const slot = host.appendChild(document.createElement('div'));
  const shell = slot.appendChild(document.createElement('div'));
  host.dataset.nodeContainerRoot = '';
  host.dataset.nodeContainer = 'other';
  slot.dataset.placementBox = 'group';
  slot.getBoundingClientRect = () => new DOMRect(20, 30, 40, 50);
  expect(placementSlot(shell, 'group', 'parent')).toBeUndefined();
  host.dataset.nodeContainer = 'parent';
  expect(placementSlot(shell, 'group', 'parent')).toMatchObject({
    element: slot,
    box: { x: 20, y: 30 },
  });
});
