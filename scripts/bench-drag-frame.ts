// Times one hover sample of a live drag in Chromium, against the frame it would run in: a still pointer
// over nested droppable containers, with the DOM measured for real.
//
//   npx tsx scripts/bench-drag-frame.ts --runs 200 --out drag-frame.json
//
// "held" samples as an unchanged frame does, reusing the drag's trials. "cleared" drops them first,
// as an explicit resample does. "dirty" restyles every pane first, so the sample also pays the reflow
// the frame would have paid anyway; "reflow" is that cost alone.
import { writeFileSync } from 'node:fs';
import { cpus, hostname, loadavg } from 'node:os';
import { chromium } from '@playwright/test';
import { build } from 'esbuild';

const args = process.argv.slice(2);
const flag = (name: string, fallback: string) => {
  const at = args.indexOf(`--${name}`);
  return at >= 0 ? (args[at + 1] as string) : fallback;
};
const RUNS = Number(flag('runs', '200'));
const OUT = flag('out', '');

const APP = `
import { createElement as h, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { asNodeId, createNode, Store, stripStrategy } from './src/index.js';
import { Container, DragProvider, Provider, StrategyRegistryProvider, useDragController } from './src/react/index.js';

const store = new Store();
const add = (id, parentId, axis) => {
  store.registerNode(createNode({
    id: asNodeId(id), kind: axis ? 'group' : 'panel',
    ...(parentId ? { parentId: asNodeId(parentId) } : {}),
    ...(axis ? { container: { strategyId: 'strip', config: { axis, gap: 2, fill: true } } } : {}),
  }));
  if (parentId) store.showNode(asNodeId(id));
};
const [cols, rows, panes] = location.hash.slice(1).split('x').map(Number);
add('root', undefined, 'x');
for (let c = 0; c < cols; c++) {
  add('c' + c, 'root', 'y');
  for (let r = 0; r < rows; r++) {
    add('c' + c + 'r' + r, 'c' + c, 'x');
    for (let p = 0; p < panes; p++) add('c' + c + 'r' + r + 'p' + p, 'c' + c + 'r' + r);
  }
}
const chrome = {
  panel: ({ node }) => h('div', { className: 'pane' }, node.id),
  group: ({ node }) => h(Container, { parentId: node.id, chrome, splitOnDrop: true, affordances: true, style: { width: '100%', height: '100%' } }),
};
const Expose = () => { const c = useDragController(); useEffect(() => { window.controller = c; }, [c]); return null; };
createRoot(document.getElementById('app')).render(
  h(StrategyRegistryProvider, { strategies: { strip: stripStrategy } },
    h(Provider, { store }, h(DragProvider, null, h(Expose),
      h('div', { style: { width: 1400, height: 800 } }, h(Container, { parentId: asNodeId('root'), chrome, splitOnDrop: true, affordances: true, style: { width: '100%', height: '100%' } }))))));
window.store = store;
`;

const { outputFiles } = await build({
  stdin: { contents: APP, resolveDir: process.cwd(), loader: 'js' },
  bundle: true,
  write: false,
  format: 'iife',
  define: { 'process.env.NODE_ENV': '"production"' },
  logLevel: 'error',
});
const script = outputFiles[0]?.text ?? '';
const browser = await chromium.launch();
const records: Record<string, unknown>[] = [];
for (const throttle of [1, 4]) {
  for (const shape of ['3x2x4', '6x4x4', '12x8x4']) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    page.on('pageerror', (error) => console.error('page:', error.message));
    await page.goto(`about:blank#${shape}`);
    await page.setContent('<!doctype html><div id="app"></div>');
    // tsx wraps the functions below in a helper the page does not have.
    await page.addScriptTag({ content: `window.__name = (fn) => fn;${script}` });
    await page.waitForFunction(() => document.querySelector('[data-node="c0r0p1"]'), undefined, {
      timeout: 8000,
    });
    await page.waitForTimeout(400);
    const session = await page.context().newCDPSession(page);
    await session.send('Emulation.setCPUThrottlingRate', { rate: throttle });
    const result = await page.evaluate(async (runs) => {
      // biome-ignore lint/suspicious/noExplicitAny: reaches the private engine to time one sample alone.
      const { controller } = window as any;
      const box = document.querySelector('[data-node="c1r1p1"]')?.getBoundingClientRect();
      if (!box) throw new Error('no pane to hover');
      const at = { x: box.x + box.width / 2 + 4, y: box.y + box.height / 2 };
      if (!controller.tryBegin('c0r0p0', { cursor: at })) throw new Error('the drag did not start');
      controller.updateHoverByPoint(at.x, at.y);
      const frame = () => new Promise((done) => requestAnimationFrame(done));
      for (let i = 0; i < 30; i++) await frame();
      const { engine } = controller;
      const before = engine.state();
      const dirty = (i: number) => {
        for (const pane of document.querySelectorAll<HTMLElement>('.pane'))
          pane.style.paddingLeft = `${i % 2}px`;
      };
      const time = async (prepare: (i: number) => void, run: () => void) => {
        const times: number[] = [];
        for (let i = 0; i < runs; i++) {
          if (i % 10 === 0) await frame();
          prepare(i);
          const start = performance.now();
          run();
          times.push(performance.now() - start);
        }
        times.sort((a, b) => a - b);
        const pick = (q: number) => Number(times[Math.floor(q * (times.length - 1))]?.toFixed(3));
        return { median: pick(0.5), p95: pick(0.95) };
      };
      const sample = () => engine.sample({ ...at });
      const clear = () => {
        engine.verdicts.invalidate();
        engine.trials.clear();
      };
      const checks = () => {
        for (const check of controller.frameChecks) check();
      };
      const out = {
        targets: engine.dropTargets.size,
        hover: JSON.stringify(before.hover),
        held: await time(() => {}, sample),
        cleared: await time(clear, sample),
        dirty: await time(dirty, sample),
        reflow: await time(dirty, () => document.body.getBoundingClientRect()),
        checks: await time(() => {}, checks),
        emitted: engine.state() !== before,
      };
      controller.cancel();
      return out;
    }, RUNS);
    records.push({ shape, throttle, ...result });
    console.log(shape, `cpu/${throttle}`, JSON.stringify(result));
    await page.close();
  }
}
await browser.close();
if (OUT) {
  writeFileSync(
    OUT,
    `${JSON.stringify({ host: hostname(), cpu: cpus()[0]?.model, load: loadavg(), runs: RUNS, records }, null, 2)}\n`,
  );
}
