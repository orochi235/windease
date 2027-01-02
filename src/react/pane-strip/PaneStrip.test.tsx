import { act, fireEvent, render } from '@testing-library/react';
import { StrictMode, useEffect, useRef, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { PaneStrip, type PaneStripProps, type StripPane } from './PaneStrip.js';

const VIEW = { w: 600, h: 100 };
const PANES: StripPane[] = [
  { id: 'files', title: 'Files', content: 'files', size: 150, min: 80 },
  { id: 'main', title: 'Main', content: 'main', fill: true, min: 100 },
  { id: 'notes', title: 'Notes', content: 'notes', size: 120, min: 80 },
];

async function show(props: Partial<PaneStripProps> = {}) {
  const at = (more: Partial<PaneStripProps> = {}) => (
    <StrictMode>
      <PaneStrip axis="x" panes={PANES} viewport={VIEW} {...props} {...more} />
    </StrictMode>
  );
  const view = render(at());
  await act(async () => {});
  const box = (text: string) => {
    let el: HTMLElement | null = view.getByText(text);
    while (el && !el.style.width) el = el.parentElement;
    if (!el) throw new Error(`${text} has no box`);
    return el;
  };
  return {
    ...view,
    update: async (more: Partial<PaneStripProps>) => {
      view.rerender(at(more));
      await act(async () => {});
    },
    width: (text: string) => Math.round(Number.parseFloat(box(text).style.width)),
    height: (text: string) => Math.round(Number.parseFloat(box(text).style.height)),
    seam: (name: string) => {
      const el = view.getByRole('separator', { name: new RegExp(name) });
      el.setPointerCapture = () => {};
      return el;
    },
  };
}

const key = async (el: HTMLElement, name: string, times = 1) => {
  for (let i = 0; i < times; i++)
    await act(async () => fireEvent.keyDown(el, { key: name, repeat: i > 0 }));
  await act(async () => fireEvent.keyUp(el, { key: name }));
};
const pointer = (clientX: number, buttons = 1) => ({
  pointerId: 1,
  pointerType: 'mouse',
  buttons,
  clientX,
  clientY: 0,
});

describe('PaneStrip', () => {
  it('gives the fill pane what the others leave', async () => {
    const { width, update } = await show();
    expect([width('files'), width('main'), width('notes')]).toEqual([150, 330, 120]);
    await update({ viewport: { w: 800, h: 100 } });
    expect([width('files'), width('main'), width('notes')]).toEqual([150, 530, 120]);
  });

  it('keeps a dragged size and reports it once, when the drag ends', async () => {
    const onSizesChange = vi.fn();
    const onSizing = vi.fn();
    const { width, seam, update } = await show({ onSizesChange, onSizing });
    await key(seam('Files'), 'ArrowRight', 3);
    expect(onSizing).toHaveBeenCalledWith('files', 174);
    expect(onSizesChange.mock.calls).toEqual([[{ files: 174 }]]);
    expect([width('files'), width('main'), width('notes')]).toEqual([174, 306, 120]);
    await update({ viewport: { w: 700, h: 100 } });
    expect([width('files'), width('main')]).toEqual([174, 406]);
  });

  it('keeps a resized pane whose id matches an inherited object property', async () => {
    const panes = PANES.map((pane) => (pane.id === 'files' ? { ...pane, id: '__proto__' } : pane));
    const onSizesChange = vi.fn();
    const { width, seam } = await show({ panes, onSizesChange });
    await key(seam('Files'), 'ArrowRight');
    expect(onSizesChange).toHaveBeenLastCalledWith({ ['__proto__']: 158 });
    expect(width('files')).toBe(158);
  });

  it('puts the sizes back on Escape and reports nothing', async () => {
    const onSizesChange = vi.fn();
    const { width, seam } = await show({ onSizesChange });
    await act(async () => fireEvent.pointerDown(seam('Files'), pointer(150)));
    await act(async () => fireEvent.pointerMove(window, pointer(200)));
    expect(width('files')).toBeGreaterThan(150);
    await act(async () => fireEvent.keyDown(window, { key: 'Escape' }));
    expect(width('files')).toBe(150);
    expect(onSizesChange).not.toHaveBeenCalled();
  });

  it('draws the sizes its host holds, and goes back when the host refuses one', async () => {
    const { width, seam, update } = await show({ sizes: { files: 200 } });
    expect(width('files')).toBe(200);
    await key(seam('Files'), 'ArrowRight');
    expect(width('files')).toBe(200);
    await update({ sizes: { files: 90 } });
    expect(width('files')).toBe(90);
  });

  it('keeps a drag through a render of its host', async () => {
    const { width, seam, update } = await show();
    await act(async () => fireEvent.pointerDown(seam('Files'), pointer(150)));
    await act(async () => fireEvent.pointerMove(window, pointer(200)));
    const dragged = width('files');
    await update({ panes: PANES.map((p) => ({ ...p })) });
    expect(width('files')).toBe(dragged);
  });

  it('brings a hidden pane back at the size it was dragged to', async () => {
    const { width, seam, update, getByText } = await show();
    await key(seam('Files'), 'ArrowRight');
    const without = PANES.map((p) => (p.id === 'files' ? { ...p, hidden: true } : p));
    await update({ panes: without });
    expect(getByText('files').closest<HTMLElement>('[style*="display: none"]')).not.toBeNull();
    expect(width('main')).toBe(480);
    await update({ panes: PANES });
    expect(width('files')).toBe(158);
  });

  it('puts each class where its rules reach', async () => {
    const panes = PANES.map((p) => ({ ...p, className: `my-${p.id}` }));
    const { container } = await show({ panes, className: 'my-strip', id: 'mine' });
    expect(container.querySelector('.my-strip.windease-zone .my-files')?.textContent).toBe('files');
    expect(container.querySelector('[data-node="mine-files"].my-files')).not.toBeNull();
    // Only the seams are tab stops; what a pane holds brings its own.
    expect(
      [...container.querySelectorAll('[tabindex]')].map((el) => el.getAttribute('role')),
    ).toEqual(['separator', 'separator']);
  });

  it.each([false, true])('focuses newly shown content with siblings hidden: %s', async (alone) => {
    function Focused() {
      const ref = useRef<HTMLButtonElement>(null);
      useEffect(() => ref.current?.focus(), []);
      return (
        <button type="button" ref={ref}>
          go
        </button>
      );
    }
    const at = (open: boolean) =>
      PANES.map((p) =>
        p.id === 'files'
          ? { ...p, hidden: !open, content: open ? <Focused /> : null }
          : { ...p, hidden: alone },
      );
    const { update, getByText } = await show({ panes: at(false) });
    await update({ panes: at(true) });
    expect(document.activeElement).toBe(getByText('go'));
  });

  it('fills the strip with the fill pane alone', async () => {
    const { width } = await show({ panes: PANES.map((p) => ({ ...p, hidden: !p.fill })) });
    expect(width('main')).toBe(600);
  });

  it('opens a folded pane at the size it had, and lets no seam size it folded', async () => {
    const onSizesChange = vi.fn();
    const { width, seam, update, ...view } = await show({ onSizesChange });
    await key(seam('Files'), 'ArrowRight');
    await update({ panes: PANES.map((p) => (p.id === 'files' ? { ...p, folded: true } : p)) });
    expect(width('files')).not.toBe(158);
    for (const el of view.queryAllByRole('separator', { name: /Files/ }))
      await key(el, 'ArrowRight');
    expect(onSizesChange).toHaveBeenCalledTimes(1);
    await update({ panes: PANES });
    expect(width('files')).toBe(158);
  });

  it('trades across a folded pane, which moves with the seams beside it', async () => {
    const panes: StripPane[] = [
      { id: 'top', title: 'Top', content: 'top', size: 200, min: 50 },
      { id: 'mid', title: 'Mid', content: 'mid', size: 100, min: 50, folded: true },
      { id: 'low', title: 'Low', content: 'low', size: 100, min: 50 },
      { id: 'end', title: 'End', content: 'end', fill: true, min: 50 },
    ];
    const onSizesChange = vi.fn();
    const viewport = { w: 100, h: 600 };
    const { height, getAllByRole } = await show({ axis: 'y', panes, viewport, onSizesChange });
    const [above, below] = getAllByRole('separator', { name: 'resize Top and Low' });
    const folded = height('mid');
    await key(above as HTMLElement, 'ArrowDown');
    expect([height('top'), height('mid'), height('low')]).toEqual([208, folded, 92]);
    await key(below as HTMLElement, 'ArrowUp', 2);
    expect([height('top'), height('mid'), height('low')]).toEqual([192, folded, 108]);
    expect(onSizesChange).toHaveBeenLastCalledWith({ top: 192, low: 108 });
  });

  it('keeps shares of the strip as it is resized', async () => {
    const onSizesChange = vi.fn();
    const panes = PANES.map((p) => (p.fill ? p : { ...p, size: 0.25 }));
    const { width, seam, update } = await show({ panes, unit: 'share', onSizesChange });
    expect([width('files'), width('main'), width('notes')]).toEqual([150, 300, 150]);
    await key(seam('Files'), 'ArrowRight', 3);
    expect(width('files')).toBe(174);
    expect(onSizesChange.mock.calls[0]?.[0].files).toBeCloseTo(174 / 600);
    await update({ viewport: { w: 1200, h: 100 } });
    expect([width('files'), width('main'), width('notes')]).toEqual([348, 552, 300]);
  });

  it.each([0.25, 0])(
    'allocates a %s share against the whole strip beside folded content',
    async (share) => {
      const panes: StripPane[] = [
        { id: 'files', title: 'Files', content: 'files', size: share },
        { id: 'main', title: 'Main', content: 'main', fill: true },
        { id: 'header', title: 'Header', content: 'header', folded: true },
      ];
      class Measure {
        constructor(private callback: ResizeObserverCallback) {}
        observe(target: Element) {
          if (!target.closest('[data-node="share-header"]')) return;
          this.callback(
            [{ target, contentRect: { width: 100, height: 100 } } as ResizeObserverEntry],
            this as unknown as ResizeObserver,
          );
        }
        unobserve() {}
        disconnect() {}
      }
      vi.stubGlobal('ResizeObserver', Measure);
      try {
        const onSizesChange = vi.fn();
        const { width, seam } = await show({ panes, id: 'share', unit: 'share', onSizesChange });
        expect(width('header')).toBe(100);
        expect(width('files')).toBe(share * 600);
        expect(width('main')).toBe(500 - share * 600);
        await key(seam('Files'), 'ArrowRight', 3);
        expect(width('files')).toBe(share * 600 + 24);
        expect(onSizesChange).toHaveBeenLastCalledWith({ files: share + 24 / 600 });
      } finally {
        vi.unstubAllGlobals();
      }
    },
  );

  it('converts an uncontrolled choice when switching between pixels and shares', async () => {
    const { width, seam, update } = await show();
    await key(seam('Files'), 'ArrowRight', 3);
    const panes = PANES.map((pane) => (pane.size ? { ...pane, size: pane.size / 600 } : pane));
    await update({ panes, unit: 'share' });
    expect(width('files')).toBe(174);
    await update({ panes, unit: 'share', viewport: { w: 1200, h: 100 } });
    expect(width('files')).toBe(348);
    await update({ panes: PANES, unit: 'px', viewport: { w: 1200, h: 100 } });
    expect(width('files')).toBe(348);
  });

  it.each([
    ['closed', 0, 24],
    ['without a size', undefined, 324],
  ])('reports a share when a pane that starts %s is dragged', async (_, size, width) => {
    const onSizesChange = vi.fn();
    const panes: StripPane[] = [
      { id: 'files', title: 'Files', content: 'files', ...(size === undefined ? {} : { size }) },
      { id: 'main', title: 'Main', content: 'main', fill: true },
    ];
    const view = await show({ panes, unit: 'share', onSizesChange });
    await key(view.seam('Files'), 'ArrowRight', 3);
    expect([view.width('files'), view.width('main')]).toEqual([width, 600 - width]);
    expect(onSizesChange.mock.calls[0]?.[0].files).toBeCloseTo(width / 600);
    await view.update({ viewport: { w: 1200, h: 100 } });
    expect(view.width('files')).toBe(width * 2);
  });

  it('holds the panes a drag did not move, and lets them grow back as the strip does', async () => {
    const panes: StripPane[] = [
      { id: 'top', title: 'Top', content: 'top', fill: true, min: 50 },
      { id: 'mid', title: 'Mid', content: 'mid', size: 200, min: 50 },
      { id: 'low', title: 'Low', content: 'low', size: 200, min: 50 },
      { id: 'end', title: 'End', content: 'end', size: 200, min: 50 },
    ];
    const onSizesChange = vi.fn();
    const { height, seam, update } = await show({
      axis: 'y',
      panes,
      viewport: { w: 100, h: 350 },
      onSizesChange,
    });
    expect(height('mid')).toBe(100);
    await key(seam('Top and'), 'ArrowDown', 2);
    const heights = () => ['top', 'mid', 'low', 'end'].map(height);
    expect(heights()).toEqual([66, 84, 100, 100]);
    expect(onSizesChange.mock.calls).toEqual([[{ mid: 84 }]]);
    await update({ viewport: { w: 100, h: 390 } });
    expect(heights()).toEqual([66, 84, 140, 100]);
    await update({ viewport: { w: 100, h: 560 } });
    expect(heights()).toEqual([76, 84, 200, 200]);
  });

  it('lets a held pane recover when another pane changes its chosen extent', async () => {
    const panes: StripPane[] = [
      { id: 'top', title: 'Top', content: 'top', fill: true, min: 50 },
      { id: 'mid', title: 'Mid', content: 'mid', size: 200, min: 50 },
      { id: 'low', title: 'Low', content: 'low', size: 200, min: 50 },
      { id: 'end', title: 'End', content: 'end', size: 200, min: 50 },
    ];
    const { height, seam, update } = await show({ axis: 'y', panes, viewport: { w: 100, h: 350 } });
    await key(seam('Top and'), 'ArrowDown', 2);
    expect(height('low')).toBe(100);
    await update({
      panes: panes.map((pane) => (pane.id === 'end' ? { ...pane, size: 50 } : pane)),
    });
    expect(height('low')).toBe(150);
  });

  it('lets squeezed shares recover when the fixed fill minimum leaves more room', async () => {
    const panes: StripPane[] = [
      { id: 'top', title: 'Top', content: 'top', fill: true, min: 150 },
      { id: 'mid', title: 'Mid', content: 'mid', size: 0.25, min: 50 },
      { id: 'low', title: 'Low', content: 'low', size: 0.25, min: 50 },
      { id: 'end', title: 'End', content: 'end', size: 0.25, min: 50 },
    ];
    const { height, seam, update } = await show({
      axis: 'y',
      panes,
      unit: 'share',
      viewport: { w: 100, h: 350 },
    });
    await key(seam('Top and'), 'ArrowDown', 2);
    expect(height('low')).toBeLessThan(88);
    await update({ viewport: { w: 100, h: 900 } });
    expect(height('low')).toBe(225);
    expect(height('end')).toBe(225);
  });

  it('lets a held pane recover as a folded header shrinks', async () => {
    let header = 90;
    const observations = new Map<Element, () => void>();
    class Measure {
      constructor(private callback: ResizeObserverCallback) {}
      observe(target: Element) {
        if (!target.closest('[data-node="measured-header"]')) return;
        const notify = () =>
          this.callback(
            [{ target, contentRect: { width: 100, height: header } } as ResizeObserverEntry],
            this as unknown as ResizeObserver,
          );
        observations.set(target, notify);
        notify();
      }
      unobserve(target: Element) {
        observations.delete(target);
      }
      disconnect() {}
    }
    vi.stubGlobal('ResizeObserver', Measure);
    try {
      const panes: StripPane[] = [
        { id: 'top', title: 'Top', content: 'top', fill: true, min: 50 },
        { id: 'mid', title: 'Mid', content: 'mid', size: 200, min: 50 },
        { id: 'low', title: 'Low', content: 'low', size: 200, min: 50 },
        { id: 'end', title: 'End', content: 'end', size: 200, min: 50 },
        { id: 'header', title: 'Header', content: 'header', size: 200, min: 50 },
      ];
      const onSizesChange = vi.fn();
      const { height, seam, update } = await show({
        id: 'measured',
        axis: 'y',
        panes,
        viewport: { w: 100, h: 450 },
        onSizesChange,
      });
      await key(seam('Top and'), 'ArrowDown', 2);
      expect(onSizesChange).toHaveBeenCalledTimes(1);
      const initial = height('low');
      await update({
        panes: panes.map((pane) => (pane.id === 'header' ? { ...pane, folded: true } : pane)),
      });
      const folded = height('low');
      expect(folded).toBeGreaterThan(initial);
      expect(height('header')).toBe(90);
      header = 50;
      await act(async () => {
        for (const notify of observations.values()) notify();
      });
      expect(height('header')).toBe(50);
      expect(height('low')).toBeGreaterThan(folded);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  describe('controlled holds in a squeezed strip', () => {
    const panes: StripPane[] = [
      { id: 'top', title: 'Top', content: 'top', fill: true, min: 50 },
      { id: 'mid', title: 'Mid', content: 'mid', size: 200, min: 50 },
      { id: 'low', title: 'Low', content: 'low', size: 200, min: 50 },
      { id: 'end', title: 'End', content: 'end', size: 200, min: 50 },
    ];
    const viewport = { w: 100, h: 350 };

    it('restores the whole row on refusal and adopts a later clamped choice', async () => {
      const sizes = {};
      const view = await show({ axis: 'y', panes, viewport, sizes });
      const extents = () => panes.map(({ id }) => view.height(id));
      await key(view.seam('Top and'), 'ArrowDown', 2);
      expect(extents()).toEqual([50, 100, 100, 100]);
      await view.update({ sizes: { mid: 90 } });
      expect(extents()).toEqual([60, 90, 100, 100]);
    });

    it('keeps accepted sibling holds when a later resize is refused or canceled', async () => {
      const view = await show({ axis: 'y', panes, viewport, sizes: {} });
      const extents = () => panes.map(({ id }) => view.height(id));
      await key(view.seam('Top and'), 'ArrowDown', 2);
      await view.update({ sizes: { mid: 84 } });
      expect(extents()).toEqual([66, 84, 100, 100]);
      await key(view.seam('Top and'), 'ArrowDown');
      expect(extents()).toEqual([66, 84, 100, 100]);
      const seam = view.seam('Top and');
      await act(async () => fireEvent.pointerDown(seam, { ...pointer(0), clientY: 66 }));
      await act(async () => fireEvent.pointerMove(window, { ...pointer(0), clientY: 80 }));
      expect(extents()[0]).toBeGreaterThan(66);
      await act(async () => fireEvent.keyDown(window, { key: 'Escape' }));
      expect(extents()).toEqual([66, 84, 100, 100]);
    });

    it.each(['replaced', 'changed'] as const)(
      'ends a hold when its pane is %s',
      async (operation) => {
        const view = await show({ axis: 'y', panes, viewport, sizes: {} });
        await key(view.seam('Top and'), 'ArrowDown', 2);
        await view.update({ sizes: { mid: 84 } });
        expect(view.height('low')).toBe(100);
        if (operation === 'changed') {
          await view.update({ sizes: { mid: 84, low: 100 } });
        } else {
          await view.update({
            sizes: { mid: 84 },
            panes: panes.map((pane) => (pane.id === 'low' ? { ...pane, id: 'other' } : pane)),
          });
        }
        await view.update({ sizes: { mid: 84 }, panes });
        expect(view.height('low')).toBeGreaterThan(100);
      },
    );
  });

  it('keeps what its panes hold mounted while they are dragged and folded', async () => {
    let mounts = 0;
    function Counter() {
      useState(() => mounts++);
      return <i>count</i>;
    }
    const panes = PANES.map((p) => (p.fill ? { ...p, content: <Counter /> } : p));
    const { seam, update } = await show({ panes });
    const first = mounts;
    await key(seam('Files'), 'ArrowRight');
    await update({ panes: panes.map((p) => (p.id === 'files' ? { ...p, hidden: true } : p)) });
    expect(mounts).toBe(first);
  });
});
