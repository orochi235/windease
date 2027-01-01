import { expect, it } from 'vitest';
import type { ContainerLayout } from '../../container-host/types.js';
import { asNodeId } from '../../node.js';
import { onScreen } from '../../space.js';
import { IDENTITY_VIEW } from '../../view.js';
import { childPointsIn } from './paneGeometry.js';

it.each([true, false])('scales displaced points on a turned pane (marked root: %s)', (marked) => {
  const container = document.body.appendChild(document.createElement('div'));
  if (marked) container.setAttribute('data-node-container-root', '');
  const child = container.appendChild(document.createElement('div'));
  const id = asNodeId('turned');
  child.setAttribute(marked ? 'data-placement-box' : 'data-node', id);
  Object.assign(child.style, {
    position: 'absolute',
    left: '70px',
    top: '70px',
    width: '100px',
    height: '100px',
    transform: 'rotate(45deg)',
  });
  const layout: ContainerLayout = {
    placements: new Map([
      [id, { x: 0, y: 0, z: 0, w: 240, h: 240, turn: { deg: 45, w: 200, h: 100 } }],
    ]),
    viewport: { w: 400, h: 400 },
    visible: { x: 0, y: 0, w: 400, h: 400 },
    view: IDENTITY_VIEW,
    mode: 'placed',
    affordances: [],
    unplaced: [],
    isPreview: true,
  };
  try {
    const map = childPointsIn(container, layout, container);
    const at = 120 + 80 * Math.SQRT1_2;
    const projected = map(id, onScreen({ x: at, y: at }));
    expect(projected?.x).toBeCloseTo(120 + 40 * Math.SQRT1_2);
    expect(projected?.y).toBeCloseTo(120 + 40 * Math.SQRT1_2);
  } finally {
    container.remove();
  }
});
