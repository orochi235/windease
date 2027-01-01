import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

const sourcePath = fileURLToPath(new URL('../src/view-dom.ts', import.meta.url)).replaceAll(
  '\\',
  '/',
);
const source = `/@fs/${sourcePath.replace(/^\//, '')}`;

const placements = [
  ['calc translate', 'translate:calc(50% + 8px) 0'],
  ['rounded translate', 'translate:round(down, 50%, 10px)'],
  ['modulo transform', 'transform:translateX(mod(50%, 23px)) rotate(20deg)'],
  ['remainder transform origin', 'rotate:90deg;transform-origin:rem(50%, 23px) 0'],
  ['percentage transform', 'transform:translateX(50%) rotate(20deg)'],
  ['origin without Typed OM', 'transform:rotate(90deg)'],
  [
    'content box',
    'padding:20px;border:2px solid;transform-box:content-box;translate:50% 0;rotate:20deg',
  ],
  ['SVG path', 'offset-path:url(#track-path);offset-distance:50%;offset-rotate:auto'],
  ['SVG rect', 'offset-path:url(#track-rect);offset-distance:40%;offset-rotate:auto'],
  ['path', 'offset-path:path("M 0 0 L 0 100");offset-distance:50%;offset-rotate:auto'],
  [
    'before a corner',
    'offset-path:path("M 0 0 L 100 0 L 100 100");offset-distance:99.75px;offset-rotate:auto',
  ],
  [
    'on a corner',
    'offset-path:path("M 0 0 L 100 0 L 100 100");offset-distance:100px;offset-rotate:auto',
  ],
  [
    'mixed path distance',
    'offset-path:path("M 0 0 L 100 0 L 100 100");offset-distance:calc(50% + 10px);offset-rotate:auto',
  ],
  [
    'shape and anchor',
    'offset-path:circle(50%) content-box;offset-distance:140%;offset-rotate:auto 30deg;offset-anchor:20% 30%;offset-position:30% 40%;scale:1.2;transform:translateX(50%)',
  ],
  ['polygon', 'offset-path:polygon(0 0, 100% 0, 50% 100%);offset-distance:-30%;offset-rotate:auto'],
  ['inset', 'offset-path:inset(10% round 12px);offset-distance:60%;offset-rotate:auto'],
  ['ray', 'offset-path:ray(45deg closest-side contain);offset-distance:60%;offset-rotate:auto'],
] as const;

for (const [name, declarations] of placements) {
  test(`projects drawn destination bounds with ${name}`, async ({ page }) => {
    await page.goto('/');
    const result = await page.evaluate(
      async ({ source, declarations, noTypedOM }) => {
        const view: typeof import('../src/view-dom.js') = await import(source);
        if (declarations.includes('url(')) {
          if (!CSS.supports('offset-path', 'url(#track-path)')) return null;
          document.body.insertAdjacentHTML(
            'beforeend',
            '<svg width="0" height="0" style="position:absolute"><path id="track-path" d="M0 0 V120"/><rect id="track-rect" x="10" y="20" width="60" height="100"/></svg>',
          );
          // Lay out the SVG resources before a CSS URL first refers to them.
          document.getElementById('track-rect')!.getBoundingClientRect();
        }
        const frame = document.body.appendChild(document.createElement('div'));
        frame.style.cssText =
          'position:relative;width:300px;height:240px;border:8px solid;padding:12px';
        const slot = frame.appendChild(document.createElement('div'));
        slot.style.cssText = `position:absolute;box-sizing:border-box;left:20px;top:30px;width:100px;height:100px;${declarations}`;
        if (noTypedOM) Object.defineProperty(slot, 'computedStyleMap', { value: undefined });

        const matrix = view.linearTransform(slot);
        const marker = slot.appendChild(document.createElement('div'));
        marker.style.cssText = 'position:absolute;top:0;left:0;width:0;height:0';
        const from = marker.getBoundingClientRect();
        // Long enough that Firefox rounding a position to 1/60 px stays under the precision asked for.
        const span = 3200;
        marker.style.left = `${span}px`;
        const right = marker.getBoundingClientRect();
        marker.remove();

        const rect = { x: 20, y: 30, z: 0, w: 200, h: 110 };
        const own = view.placementTransform(slot, getComputedStyle(slot), rect);
        const projected = view.transformedPlacementBounds({ a: 1, b: 0, c: 0, d: 1 }, rect, own);
        slot.style.width = '200px';
        slot.style.height = '110px';
        const drawn = slot.getBoundingClientRect();
        const parent = frame.getBoundingClientRect();
        frame.remove();
        return {
          linear: [matrix.a, matrix.b],
          measured: [(right.x - from.x) / span, (right.y - from.y) / span],
          projected: [projected.x, projected.y, projected.w, projected.h],
          drawn: [drawn.x - parent.x - 8, drawn.y - parent.y - 8, drawn.width, drawn.height],
        };
      },
      { source, declarations, noTypedOM: name === 'origin without Typed OM' },
    );
    test.skip(result === null, 'SVG references in CSS motion paths are unavailable');
    if (!result) return;
    for (const [index, value] of result.linear.entries())
      expect(value).toBeCloseTo(result.measured[index]!, 3);
    for (const [index, value] of result.projected.entries())
      expect(value).toBeCloseTo(result.drawn[index]!, 1);
  });
}

test('measures nested SVG CSS percentages in the enclosing viewport', async ({ page }) => {
  await page.goto('/');
  const sizes = await page.evaluate(async (source) => {
    const { ownBox }: typeof import('../src/view-dom.js') = await import(source);
    const frame = document.body.appendChild(document.createElement('div'));
    frame.innerHTML = `<svg style="width:400px;height:200px;rotate:30deg" viewBox="0 0 400 200">
      <svg width="100" height="40" style="width:50%;height:calc(40% + 10px)">
        <svg width="20" height="20" style="width:50%;height:50%"></svg>
      </svg>
    </svg>`;
    const result = [...frame.querySelectorAll('svg svg')].map((svg) =>
      ownBox(svg, svg.getBoundingClientRect()).size(),
    );
    frame.remove();
    return result;
  }, source);
  expect(sizes).toEqual([
    { w: 200, h: 90 },
    { w: 100, h: 45 },
  ]);
});

test('drops over the rendered children of a display contents target', async ({ page }) => {
  await page.goto('/');
  const entry = fileURLToPath(new URL('../src/index.ts', import.meta.url)).replaceAll(
    '\u005c',
    '/',
  );
  const parent = await page.evaluate(
    async (entry) => {
      const { asNodeId, createNode, DragController, Store }: typeof import('../src/index.js') =
        await import(entry);
      const store = new Store();
      const origin = asNodeId('origin');
      const destination = asNodeId('destination');
      const pane = asNodeId('pane');
      for (const id of [origin, destination])
        store.registerNode(createNode({ id, container: { strategyId: 'strip', config: {} } }));
      store.registerNode(createNode({ id: pane, parentId: origin }));
      store.showNode(pane);
      const target = document.body.appendChild(document.createElement('section'));
      target.style.display = 'contents';
      const child = target.appendChild(document.createElement('div'));
      child.style.cssText = 'position:fixed;left:200px;top:100px;width:100px;height:100px';
      const controller = new DragController(store);
      const off = controller.registerDropTarget(destination, target);
      controller.tryBegin(pane);
      controller.drop({ x: 250, y: 150 });
      off();
      target.remove();
      return store.truth.getParent(pane)?.id;
    },
    `/@fs/${entry.replace(/^\//, '')}`,
  );
  expect(parent).toBe('destination');
});

test('SVG hit clipping agrees with rendered view boxes and nested graphic bounds', async ({
  page,
}) => {
  await page.goto('/');
  const clipPath = fileURLToPath(new URL('../src/clip-box.ts', import.meta.url)).replaceAll(
    '\\',
    '/',
  );
  const results = await page.evaluate(
    async (modulePath) => {
      const { pointInVisibleBox }: typeof import('../src/clip-box.js') = await import(modulePath);
      const cases = [
        {
          tag: 'g',
          close: 'g',
          clip: 'inset(0 50% 0 0) view-box',
          x: 10,
          w: 120,
          samples: [75, 105],
        },
        {
          tag: 'svg x="0" y="0" width="50%" height="100%"',
          close: 'svg',
          clip: 'inset(0 50% 0 0)',
          x: 10,
          w: 60,
          samples: [35, 45],
        },
      ];
      return cases.map(({ tag, close, clip, x, w, samples }) => {
        document.body.style.margin = '0';
        document.body.innerHTML = `
        <svg width="200" height="100" viewBox="0 0 200 100" style="overflow: visible">
          <${tag} style="clip-path: ${clip}">
            <rect id="pane" x="${x}" y="0" width="${w}" height="60" fill="red" />
          </${close}>
        </svg>`;
        const pane = document.getElementById('pane')!;
        return samples.map((x) => ({
          browser: document.elementFromPoint(x, 25) === pane,
          library: pointInVisibleBox({ x, y: 25 } as import('../src/space.js').ScreenPoint, pane),
        }));
      });
    },
    `/@fs/${clipPath.replace(/^\//, '')}`,
  );
  expect(results).toEqual([
    [
      { browser: true, library: true },
      { browser: false, library: false },
    ],
    [
      { browser: true, library: true },
      { browser: false, library: false },
    ],
  ]);
});

test('samples motion paths locally without mutating the observed document', async ({ page }) => {
  await page.goto('/');
  const result = await page.evaluate(async (source) => {
    const view: typeof import('../src/view-dom.js') = await import(source);
    document.documentElement.style.transform = 'rotate(90deg)';
    const slot = document.body.appendChild(document.createElement('div'));
    slot.style.cssText =
      'position:absolute;width:40px;height:40px;offset-path:path("M 0 0 L 120 0");offset-distance:50%';
    const matrix = view.linearTransform(slot);
    view.drawnBoxTransform(slot);
    const observer = new MutationObserver(() => undefined);
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
    });
    for (let i = 0; i < 3; i++) view.drawnBoxTransform(slot);
    const mutations = observer.takeRecords().length;
    observer.disconnect();
    return { a: matrix.a, b: matrix.b, mutations };
  }, source);
  expect(result.a).toBeCloseTo(0);
  expect(result.b).toBeCloseTo(1);
  expect(result.mutations).toBe(0);
});

test('reads a resized custom pane in its original selector position', async ({ page }) => {
  await page.goto('/');
  const result = await page.evaluate(async (source) => {
    const view: typeof import('../src/view-dom.js') = await import(source);
    let connections = 0;
    customElements.define(
      'resize-probe-pane',
      class extends HTMLElement {
        connectedCallback() {
          connections++;
        }
      },
    );
    const style = document.head.appendChild(document.createElement('style'));
    style.textContent = 'resize-probe-pane:last-child { transform: translateX(50%); }';
    const row = document.body.appendChild(document.createElement('div'));
    row.style.display = 'flex';
    const slot = row.appendChild(document.createElement('resize-probe-pane'));
    slot.style.cssText = 'width:100px;height:30px;box-sizing:border-box';
    Object.defineProperty(slot, 'computedStyleMap', { value: undefined });
    const transform = view.placementTransform(slot, getComputedStyle(slot), {
      x: 0,
      y: 0,
      z: 0,
      w: 200,
      h: 30,
    });
    return { shift: transform?.x, connections, width: slot.getBoundingClientRect().width };
  }, source);
  expect(result).toEqual({ shift: 100, connections: 1, width: 100 });
});

test('remeasures a stepped translation across a fractional size boundary', async ({ page }) => {
  await page.goto('/');
  const shift = await page.evaluate(async (source) => {
    const view: typeof import('../src/view-dom.js') = await import(source);
    const slot = document.body.appendChild(document.createElement('div'));
    slot.style.cssText = 'width:99.75px;height:30px;transform:translateX(round(down, 50%, 10px))';
    return view.placementTransform(slot, getComputedStyle(slot), {
      x: 0,
      y: 0,
      z: 0,
      w: 100,
      h: 30,
    })?.x;
  }, source);
  expect(shift).toBe(50);
});

test('keeps a motion probe on the correct side of a fractional corner', async ({ page }) => {
  await page.goto('/');
  const turn = await page.evaluate(async (source) => {
    const view: typeof import('../src/view-dom.js') = await import(source);
    const frame = document.body.appendChild(document.createElement('div'));
    frame.style.cssText = 'position:relative;width:100.4px;height:100px';
    const slot = frame.appendChild(document.createElement('div'));
    slot.style.cssText =
      'position:absolute;left:0;top:0;width:10px;height:10px;offset-path:polygon(0 0, 100% 0, 100% 100%);offset-distance:100.2px;offset-rotate:auto';
    if (!CSS.supports('offset-path', 'polygon(0 0, 100% 0, 100% 100%)')) return null;
    const before = view.linearTransform(slot);
    frame.style.width = '99.6px';
    const after = view.linearTransform(slot);
    return { before, after };
  }, source);
  test.skip(turn === null, 'CSS polygon motion paths are unavailable');
  expect(turn?.before.a).toBeCloseTo(1);
  expect(turn?.before.b).toBeCloseTo(0);
  expect(turn?.after.a).toBeCloseTo(0, 1);
  expect(turn?.after.b).toBeCloseTo(1, 1);
});
