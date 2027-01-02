import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { boxOf, openStory, settledBox } from './fixtures.js';

const measurementSource = `/@fs/${fileURLToPath(new URL('../src/index.ts', import.meta.url))
  .replaceAll('\u005c', '/')
  .replace(/^\//, '')}`;

const STORY = 'content-sizing--content-sized-dock';

test.describe('content-driven sizing', () => {
  for (const change of ['attribute', 'detached', 'query', 'shadow'] as const) {
    test(`remeasures intrinsic width after a ${change} change`, async ({ page }) => {
      await page.goto(`/?story=content-sizing--intrinsic-width-observation&change=${change}`);
      const row = page.locator(`[data-intrinsic="${change}"]`);
      const width = () => row.locator('output').textContent().then(Number);
      await expect.poll(width).toBeGreaterThan(0);
      const initial = await width();
      await row.getByRole('button', { name: 'Widen text' }).click();
      await expect.poll(width).toBeGreaterThan(initial);
    });
  }

  test('remeasures after reinsertion at the same observed size', async ({ page }) => {
    await page.goto('/?story=content-sizing--intrinsic-width-observation');
    const row = page.locator('[data-intrinsic="attribute"]');
    const reported = row.locator('output');
    await expect
      .poll(async () => Number(await reported.textContent()), { timeout: 30_000 })
      .toBeGreaterThan(0);
    const initial = Number(await reported.textContent());
    await row.locator('.intrinsic-test-measure').evaluate((el) => {
      const parent = document.createElement('div');
      parent.className = 'intrinsic-test-wide';
      el.parentElement!.after(parent);
      el.remove();
      queueMicrotask(() => parent.append(el));
    });
    await expect.poll(async () => Number(await reported.textContent())).toBeGreaterThan(initial);
  });

  test('observes font load notifications from the adopted document', async ({ page }) => {
    await page.goto('/?story=content-sizing--intrinsic-width-observation');
    const row = page.locator('[data-intrinsic="attribute"]');
    const reported = row.locator('output');
    await expect
      .poll(async () => Number(await reported.textContent()), { timeout: 30_000 })
      .toBeGreaterThan(0);
    const initial = Number(await reported.textContent());
    await row.locator('.intrinsic-test-measure').evaluate((el) => {
      const frame = document.createElement('iframe');
      frame.title = 'Adopted measurement';
      document.body.append(frame);
      const doc = frame.contentDocument!;
      const css = doc.createElement('style');
      css.textContent =
        '.intrinsic-test-measure { width: 50px; height: 20px; white-space: nowrap; font: 12px monospace }';
      doc.head.append(css);
      doc.body.append(el);
    });
    const adopted = page
      .frameLocator('[title="Adopted measurement"]')
      .locator('.intrinsic-test-measure');
    await expect(adopted).toHaveCSS('width', '50px');
    await adopted.evaluate((el) => {
      const doc = el.ownerDocument;
      doc.styleSheets[0]!.insertRule('.intrinsic-test-measure { letter-spacing: 8px }');
      doc.fonts.dispatchEvent(new Event('loadingdone'));
    });
    await expect.poll(async () => Number(await reported.textContent())).toBeGreaterThan(initial);
  });

  test('probes max-content without starting a width transition', async ({ page }) => {
    await page.goto('/?story=content-sizing--intrinsic-width-observation&change=transition');
    const row = page.locator('[data-intrinsic="transition"]');
    const measure = row.locator('.intrinsic-test-measure');
    const expected = await measure.evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return range.getBoundingClientRect().width;
    });
    await expect
      .poll(async () => Number(await row.locator('output').textContent()))
      .toBeCloseTo(expected, 1);
    await expect(measure).toHaveCSS('width', '50px');
    await expect(measure).not.toHaveAttribute('data-transition-ran', '');
  });

  for (const box of ['border-box', 'content-box']) {
    test(`excludes a persistent scrollbar gutter from ${box} natural widths`, async ({
      page,
      browserName,
    }) => {
      const story = `/?story=content-sizing--scrollbar-measurement&box=${box}`;
      await page.goto(story);
      const measure = page.getByTestId('scroll-measure');
      const reportedWidth = page.getByTestId('reported-width');
      const reportedHeight = page.getByTestId('reported-height');
      const { width, gutter } = await measure.evaluate((el) => ({
        width: el.clientWidth - 10,
        gutter: (el as HTMLElement).offsetWidth - el.clientWidth - 4,
      }));
      // Firefox has no `::-webkit-scrollbar` to force a gutter, so its overlay scrollbars leave none.
      if (browserName !== 'firefox') expect(gutter).toBeGreaterThan(0);
      await expect(reportedWidth).toHaveText(String(width));
      const height = Number(await reportedHeight.textContent());
      await page.getByRole('button', { name: 'Pad shell' }).click();
      await expect(reportedHeight).toHaveText(String(height + 8));
      await expect(reportedWidth).toHaveText(String(width));

      await page.goto(`${story}&probe=intrinsic`);
      await expect(measure).toHaveAttribute('data-probe', 'max-content');
      await expect(reportedWidth).toHaveText('123');
    });
  }

  test('keeps panes in a row inside a content-sized flow Zone', async ({ page }) => {
    await openStory(page, 'content-sizing--content-sized-flow-zone');
    const zone = page.locator('[data-node="flow-palette"]');
    const first = zone.locator('[data-node="swatch-a"]');
    const second = zone.locator('[data-node="swatch-b"]');
    await expect(zone.locator('.windease-measure')).toHaveCSS('display', 'flex');
    await expect.poll(async () => (await boxOf(zone)).h).toBe(32);
    const a = await settledBox(first);
    const b = await settledBox(second);
    expect(Math.round(b.x - a.x)).toBe(88);
    expect(Math.round(b.y - a.y)).toBe(0);
  });

  test('retains allocated cross-axis layouts and measures margins in block flow', async ({
    page,
  }) => {
    await openStory(page, 'content-sizing--content-sized-flow-axes');
    const flex = page.getByTestId('width-only-flex');
    const grid = page.getByTestId('width-only-grid');
    await expect.poll(async () => (await boxOf(flex)).h).toBe(300);
    await expect.poll(async () => (await boxOf(grid)).h).toBe(300);
    const flexStart = await settledBox(page.getByTestId('flex-first'));
    const flexEnd = await settledBox(page.getByTestId('flex-last'));
    expect(Math.round(flexEnd.y - flexStart.y)).toBe(280);
    const gridStart = await settledBox(page.getByTestId('grid-first'));
    const gridEnd = await settledBox(page.getByTestId('grid-last'));
    expect(Math.round(gridEnd.y - gridStart.y)).toBe(150);
    await expect.poll(async () => (await boxOf(page.getByTestId('block-flow'))).h).toBe(42);
  });

  test('leaves a fixed toast in a measured flow pane anchored to the window', async ({ page }) => {
    await openStory(page, 'content-sizing--content-sized-flow-axes');
    await expect.poll(async () => (await boxOf(page.getByTestId('block-flow'))).h).toBe(42);
    await expect
      .poll(() => boxOf(page.getByTestId('fixed-toast')))
      .toEqual({ x: 1064, y: 760, w: 120, h: 24 });
  });

  test('measures a grid-styled panel at its natural height', async ({ page }) => {
    await openStory(page, 'content-sizing--grid-styled-panel');
    const panel = page.locator('[data-node="grid-palette"]');
    await expect(panel).toHaveCSS('display', 'grid');
    await expect.poll(async () => (await boxOf(panel)).h).toBe(24);
  });

  test('a pane is as tall as its contents, not an equal share', async ({ page }) => {
    await openStory(page, STORY);
    // Three panes with 2, 3 and 1 rows. An equal share would make them equal;
    // jsdom cannot tell the difference because it measures nothing.
    // Sizing is two-pass, and the first pass is the equal share.
    await expect
      .poll(async () => {
        const ids = ['palette-1', 'palette-2', 'palette-3'];
        const hs = await Promise.all(
          ids.map(async (id) => (await boxOf(page.locator(`[data-node="${id}"]`))).h),
        );
        return ids
          .map((id, i) => ({ id, h: hs[i] ?? 0 }))
          .sort((a, b) => b.h - a.h)
          .map((p, i, all) => (i > 0 && all[i - 1]?.h === p.h ? `${p.id} (tied)` : p.id));
      })
      .toEqual(['palette-2', 'palette-1', 'palette-3']);
  });

  test('a capped width-content pane wraps at its cap and grows back when the cap lifts', async ({
    page,
  }) => {
    await openStory(page, 'content-sizing--capped-content-width');
    const note = page.locator('[data-node="note"]');
    const measure = note.locator('.windease-measure');
    await expect.poll(async () => Math.round((await boxOf(note)).w)).toBe(140);
    // Wrapping at the cap: the box drawing the text is no wider than the pane.
    await expect.poll(async () => (await boxOf(measure)).w).toBeLessThanOrEqual(140);
    await expect.poll(async () => (await boxOf(measure)).h).toBeGreaterThan(30);
    await page.getByTestId('toggle-cap').click();
    await expect.poll(async () => (await boxOf(note)).w).toBeGreaterThan(200);
    // The pane beside it has the rest of the 520px row.
    const rest = page.locator('[data-node="note-rest"]');
    await expect
      .poll(async () => Math.round((await boxOf(note)).w + (await boxOf(rest)).w))
      .toBe(514);
  });

  test('width measurement uses the physical width in vertical text', async ({ page }) => {
    await openStory(page, STORY);
    await page.evaluate(() => {
      const pane = document.createElement('div');
      pane.style.cssText = 'width: 300px; height: 250px; writing-mode: vertical-rl';
      const measure = document.createElement('div');
      // The width the host reads for a width-content pane: the box laid out
      // at max-content (`observeNatural`'s `width: 'max-content'`).
      measure.className = 'windease-measure';
      measure.style.width = 'max-content';
      measure.dataset.testid = 'vertical-width-measure';
      const content = document.createElement('div');
      content.style.cssText = 'width: 123px; height: 45px';
      measure.append(content);
      pane.append(measure);
      document.body.append(pane);
    });
    await expect(page.getByTestId('vertical-width-measure')).toHaveCSS('width', '123px');
  });

  test('the measurement box contains floated content', async ({ page }) => {
    await openStory(page, STORY);
    await page.evaluate(() => {
      const measure = document.createElement('div');
      measure.className = 'windease-measure';
      measure.dataset.testid = 'float-measure';
      const content = document.createElement('div');
      content.style.cssText = 'float: left; width: 60px; height: 96px';
      measure.append(content);
      document.body.append(measure);
    });
    await expect(page.getByTestId('float-measure')).toHaveCSS('height', '96px');
  });

  test('adding content grows the pane with no size written', async ({ page }) => {
    await openStory(page, STORY);
    const pane = page.locator('[data-node="palette-1"]');
    const before = (await settledBox(pane)).h;
    await page.getByTestId('add-row').click();
    await expect.poll(async () => (await boxOf(pane)).h).toBeGreaterThan(before);
  });

  test('overflowing rows stay reachable inside the dock', async ({ page }) => {
    await openStory(page, STORY);
    const dock = page.getByTestId('dock-scroll');
    await dock.evaluate((el) => {
      (el as HTMLElement).style.scrollbarGutter = 'stable';
    });
    const add = page.getByTestId('add-row');
    for (let i = 0; i < 18; i++) await add.click();
    await expect
      .poll(() => dock.evaluate((el) => el.scrollHeight - el.clientHeight))
      .toBeGreaterThan(0);
    await expect.poll(() => dock.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
    const last = page.getByText('row 20', { exact: true });
    await last.scrollIntoViewIfNeeded();
    await expect(last).toBeInViewport({ ratio: 1 });
  });

  test('the layout settles instead of oscillating', async ({ page }) => {
    await openStory(page, STORY);
    const pane = page.locator('[data-node="palette-1"]');
    const before = (await settledBox(pane)).h;
    await page.getByTestId('add-row').click();

    // Sizing is deliberately two-pass — the pane is laid out, measured, then
    // laid out again — so wait for the change to arrive, then for it to hold.
    // A box that holds before it has moved has not settled, it has not started.
    await expect.poll(async () => (await boxOf(pane)).h).toBeGreaterThan(before);
    const settled = (await settledBox(pane)).h;

    // And it stays there: a cycle that re-triggered itself would move again.
    await page.waitForTimeout(400);
    expect((await settledBox(pane)).h).toBe(settled);
  });

  test('dragging a gutter pins the pane against further measurement', async ({ page }) => {
    await openStory(page, STORY);
    await expect(page.locator('[data-affordance-kind="resize-y"]').first()).toHaveCSS(
      'background-color',
      'rgb(100, 116, 139)',
    );
    const pane = page.locator('[data-node="palette-1"]');
    const gutter = page.locator('[role="separator"]').first();
    const g = await settledBox(gutter);
    await page.mouse.move(g.x + g.w / 2, g.y + g.h / 2);
    await page.mouse.down();
    await page.mouse.move(g.x + g.w / 2, g.y + g.h / 2 + 60, { steps: 10 });
    await page.mouse.up();
    const pinned = (await settledBox(pane)).h;
    await page.getByTestId('add-row').click();
    await page.waitForTimeout(300);
    expect((await settledBox(pane)).h).toBe(pinned);
  });

  test('releasing the size hands the pane back to measurement', async ({ page }) => {
    await openStory(page, STORY);
    const pane = page.locator('[data-node="palette-1"]');
    const release = page.getByTestId('release-size');
    await expect(release).toBeDisabled();
    const content = (await settledBox(pane)).h;

    const gutter = page.locator('[role="separator"]').first();
    const g = await settledBox(gutter);
    await page.mouse.move(g.x + g.w / 2, g.y + g.h / 2);
    await page.mouse.down();
    await page.mouse.move(g.x + g.w / 2, g.y + g.h / 2 + 60, { steps: 10 });
    await page.mouse.up();
    await expect.poll(async () => (await boxOf(pane)).h).toBeGreaterThan(content);
    const pinned = (await settledBox(pane)).h;

    await page.getByTestId('add-row').click();
    await page.waitForTimeout(300);
    expect((await settledBox(pane)).h).toBe(pinned);

    // Back on measurement, and measuring what it holds now — the row added
    // while pinned counts, so this is taller than the height it started at.
    await release.click();
    await expect.poll(async () => (await boxOf(pane)).h).toBeGreaterThan(content);
    await expect.poll(async () => (await boxOf(pane)).h).toBeLessThan(pinned);
    await expect(release).toBeDisabled();
  });

  test('the second gutter can pin and release Palette 2 independently', async ({ page }) => {
    await openStory(page, STORY);
    const second = page.locator('[data-node="palette-2"]');
    const content = (await settledBox(second)).h;
    const release = page.getByTestId('release-size-2');
    await expect(release).toBeDisabled();
    await page.locator('[role="separator"]').nth(1).press('ArrowDown');
    await expect.poll(async () => (await boxOf(second)).h).toBeGreaterThan(content);
    await expect(page.getByTestId('release-size')).toBeDisabled();
    await release.click();
    await expect(release).toBeDisabled();
    await expect.poll(async () => (await boxOf(second)).h).toBeCloseTo(content, 0);
  });

  test('a short pinned palette clips painting while keeping its full measurement', async ({
    page,
  }) => {
    await openStory(page, STORY);
    const first = page.locator('[data-node="palette-1"]');
    const release = page.getByTestId('release-size');
    await page.locator('[role="separator"]').first().press('Home');
    await expect(release).toBeEnabled();
    await expect(first).toHaveCSS('overflow-y', 'clip');
    const pinned = (await settledBox(first)).h;
    await page.getByTestId('add-row').click();
    await page.getByTestId('add-row').click();
    const last = first.getByText('row 4', { exact: true });
    const point = await settledBox(last);
    expect(point.y).toBeGreaterThan((await settledBox(first)).y + pinned);
    const hit = await page.evaluate(
      ({ x, y }) =>
        document.elementFromPoint(x, y)?.closest('[data-node]')?.getAttribute('data-node'),
      { x: point.x + point.w / 2, y: point.y + point.h / 2 },
    );
    expect(hit).toBe('palette-2');
    await release.click();
    await expect.poll(async () => (await boxOf(first)).h).toBeGreaterThan(pinned);
  });
});

test.describe('gutter keyboard operation', () => {
  test('a gutter is reachable by Tab and resizes on an arrow key', async ({ page }) => {
    await openStory(page, STORY);
    const pane = page.locator('[data-node="palette-1"]');
    const before = (await settledBox(pane)).h;
    await page.locator('[role="separator"]').first().focus();
    await expect(page.locator('[role="separator"]').first()).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect.poll(async () => (await boxOf(pane)).h).toBeGreaterThan(before);
  });

  test('aria-valuenow tracks what the pane actually became', async ({ page }) => {
    await openStory(page, STORY);
    const gutter = page.locator('[role="separator"]').first();
    await gutter.focus();
    await page.keyboard.press('ArrowDown');
    await expect
      .poll(async () => {
        const now = Number(await gutter.getAttribute('aria-valuenow'));
        const h = (await boxOf(page.locator('[data-node="palette-1"]'))).h;
        return Math.abs(now - h);
      })
      .toBeLessThanOrEqual(1);
  });
});

test.describe('the measurement box', () => {
  test('a pane sized by its width alone gives its content the height it was placed at', async ({
    page,
  }) => {
    await openStory(page, 'content-sizing--width-only-fill');
    // The Panel's own border takes two of its 120 pixels.
    for (const [id, height] of [
      ['fill-chrome', 120],
      ['fill-panel', 118],
      ['fill-imperative', 120],
    ] as const) {
      await expect.poll(async () => (await boxOf(page.getByTestId(id))).h).toBe(height);
    }
  });

  test('leaving Width Only Fill releases the imperative pane with its zone', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await openStory(page, 'content-sizing--width-only-fill');
    await expect(page.getByTestId('fill-imperative')).toBeVisible();
    await page.getByRole('link', { name: 'Withheld card', exact: true }).click();
    await expect(page.getByTestId('toggle-wide')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('a withheld card is measured without scroll range or paint', async ({ page }) => {
    await openStory(page, 'content-sizing--withheld-card');
    const hosts = ['container', 'zone'].map((kind) => page.locator(`.cs-hand-${kind}`));
    const cards = ['withheld-chrome', 'withheld-panel'].map((id) => page.getByTestId(id));
    const laidOutWidth = (el: HTMLElement) => el.offsetWidth;
    for (const rtl of [false, true]) {
      if (rtl) await page.getByTestId('toggle-rtl').click();
      // The Panel's own border takes two of its 400 pixels.
      await expect.poll(() => cards[0]!.evaluate(laidOutWidth)).toBe(400);
      await expect.poll(() => cards[1]!.evaluate(laidOutWidth)).toBe(398);
      for (const host of hosts) {
        expect(await host.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
        const reach = await host.evaluate((el) => {
          el.scrollLeft = -1000;
          const low = el.scrollLeft;
          el.scrollLeft = 1000;
          return [low, el.scrollLeft].map(Math.abs);
        });
        expect(reach).toEqual([0, 0]);
      }
      for (const card of cards) {
        const badge = card.locator('.cs-badge');
        expect(await badge.evaluate((el) => el.getBoundingClientRect().width)).toBe(0);
      }
    }
    await page.getByTestId('toggle-wide').click();
    for (const card of cards) {
      await expect.poll(async () => (await boxOf(card.locator('.cs-badge'))).w).toBe(80);
    }
    const [chromeBadge, panelBadge] = await Promise.all(
      cards.map((card) => settledBox(card.locator('.cs-badge'))),
    );
    expect(chromeBadge!.y + chromeBadge!.h).toBeLessThanOrEqual(panelBadge!.y);
  });

  test('a width-only shelf card grows and shrinks with its content', async ({ page }) => {
    await openStory(page, 'content-sizing--width-only-shelf');
    const panel = page.locator('[data-node="width-only-card"]');
    const toggle = page.getByRole('button', { name: 'Toggle card height' });
    await expect.poll(async () => (await boxOf(panel)).h).toBe(82);
    await toggle.click();
    await expect.poll(async () => (await boxOf(panel)).h).toBe(102);
    await toggle.click();
    await expect.poll(async () => (await boxOf(panel)).h).toBe(82);
  });

  test('quarter-turned content wraps and settles at the upright width', async ({ page }) => {
    await openStory(page, 'content-sizing--turned-content');
    const panels = ['turned-both', 'turned-width'].map((id) => page.locator(`[data-node="${id}"]`));
    for (const panel of panels) {
      await expect.poll(() => boxOf(panel)).toMatchObject({ w: 26, h: 182 });
      await expect.poll(() => settledBox(panel)).toMatchObject({ w: 26, h: 182 });
    }
    await page.getByRole('button', { name: 'Toggle shelf width' }).click();
    for (const panel of panels) {
      await expect.poll(() => boxOf(panel)).toMatchObject({ w: 182, h: 26 });
    }
  });

  test('a turned panel keeps its size when its border is measured again', async ({ page }) => {
    await openStory(page, 'content-sizing--turned-panel');
    const panel = page.locator('[data-node="turned"]');
    await expect.poll(() => boxOf(panel)).toMatchObject({ w: 38, h: 200 });
    await page.getByTestId('toggle-border').click();
    await expect.poll(() => boxOf(panel)).toMatchObject({ w: 46, h: 200 });
    await page.getByTestId('toggle-border').click();
    await expect.poll(() => boxOf(panel)).toMatchObject({ w: 38, h: 200 });
  });
});

test('measures inline text in layout pixels as text and available width change', async ({
  page,
}) => {
  await page.goto('/?story=content-sizing--inline-text-measurement');
  const width = () => page.getByTestId('inline-width').textContent().then(Number);
  const height = () => page.getByTestId('inline-height').textContent().then(Number);
  await expect.poll(width).toBeGreaterThan(140);
  const oneLine = await height();
  await page.getByRole('button', { name: 'Toggle available width' }).click();
  await expect.poll(height).toBeGreaterThan(oneLine);
  const wrapped = await height();
  await page.getByRole('button', { name: 'Toggle text length' }).click();
  await expect.poll(height).toBeGreaterThan(wrapped);
  await page.getByRole('button', { name: 'Toggle display' }).click();
  await expect.poll(width).toBe(80);
  await page.getByRole('button', { name: 'Toggle display' }).click();
  await expect.poll(width).toBeLessThan(80);
});

test('reports the unwrapped intrinsic width of inline text', async ({ page }) => {
  await page.goto('/?story=content-sizing--inline-text-measurement&intrinsic');
  const width = () => page.getByTestId('inline-width').textContent().then(Number);
  const height = () => page.getByTestId('inline-height').textContent().then(Number);
  await expect.poll(width).toBeGreaterThan(140);
  const unwrapped = await width();
  const oneLine = await height();
  await page.getByRole('button', { name: 'Toggle available width' }).click();
  await expect.poll(height).toBeGreaterThan(oneLine);
  await expect.poll(width).toBe(unwrapped);
  await page.getByRole('button', { name: 'Toggle text length' }).click();
  await expect.poll(width).toBeGreaterThan(unwrapped);
});

test('probes auto height at the drawn width without flex or grid stretch', async ({ page }) => {
  await page.goto('/');
  const samples = await page.evaluate(async (source) => {
    const { asNodeId, ContainerHost, Store }: typeof import('../src/index.js') = await import(
      source
    );
    const cases = [
      ['display:flex;width:200px;align-items:start', 'flex:1 1 0;min-width:0', 100, 40],
      ['display:flex;width:200px;height:200px', 'flex:1 1 0;min-width:0', 100, 40],
      [
        'display:flex;flex-direction:column;width:100px;height:25px',
        'flex:1 1 0;min-height:0',
        100,
        40,
      ],
      ['display:grid;width:100px;height:200px', '', 100, 40],
      [
        'display:flex;width:200px;height:200px',
        'flex:1 1 0;box-sizing:border-box;padding:10px;min-width:0',
        100,
        40,
      ],
      ['display:flex;width:200px;height:200px', 'flex:1 1 0;writing-mode:vertical-rl', 100, 60],
    ] as const;
    return Promise.all(
      cases.map(async ([parentStyle, style, width, naturalHeight]) => {
        const parent = document.createElement('div');
        parent.style.cssText = parentStyle;
        const measure = document.createElement('div');
        measure.style.cssText = `font: 20px/20px monospace;${style}`;
        if (style.includes('vertical')) {
          const child = document.createElement('div');
          child.style.height = '60px';
          measure.append(child);
        } else measure.textContent = '123456 123456';
        const sibling = document.createElement('div');
        sibling.style.cssText = 'flex:none;width:100px';
        parent.append(measure);
        if (parentStyle.includes('width:200px')) parent.append(sibling);
        document.body.append(parent);
        const drawnWidth = measure.offsetWidth;
        const host = new ContainerHost(new Store(), asNodeId('owner'), new Map());
        const id = asNodeId('measured');
        host.observeNatural(id, measure, undefined, { height: 'auto' });
        for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
        const height = host.naturalSize(id)?.h;
        host.destroy();
        parent.remove();
        return { drawnWidth, width, height, naturalHeight };
      }),
    );
  }, measurementSource);
  for (const { drawnWidth, width, height, naturalHeight } of samples) {
    expect(drawnWidth).toBe(width);
    expect(height).toBeCloseTo(naturalHeight);
  }
});

test('keeps a running opacity transition during an intrinsic size probe', async ({ page }) => {
  await page.goto('/');
  const preserved = await page.evaluate(async (source) => {
    const { asNodeId, ContainerHost, Store }: typeof import('../src/index.js') = await import(
      source
    );
    const measure = document.createElement('div');
    measure.style.cssText = 'width:50px;height:20px;opacity:0;transition:opacity 10s linear';
    measure.textContent = 'Some measurable text';
    document.body.append(measure);
    void getComputedStyle(measure).opacity;
    measure.style.opacity = '1';
    const fade = measure.getAnimations()[0]!;
    await fade.ready;
    const host = new ContainerHost(new Store(), asNodeId('owner'), new Map());
    const id = asNodeId('measured');
    host.observeNatural(id, measure, undefined, { width: 'max-content' });
    for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
    const result = {
      measured: (host.naturalSize(id)?.w ?? 0) > 50,
      sameTransition: measure.getAnimations().includes(fade),
      stillFading: Number(getComputedStyle(measure).opacity) < 1,
    };
    host.destroy();
    measure.remove();
    return result;
  }, measurementSource);
  expect(preserved).toEqual({ measured: true, sameTransition: true, stillFading: true });
});

test('follows preview, pointer and scroll clip bindings into an adopted document', async ({
  page,
}) => {
  await page.goto('/');
  const result = await page.evaluate(
    async ({ entry, hostModule }) => {
      const { asNodeId, ContainerHost, Store, createNode }: typeof import('../src/index.js') =
        await import(entry);
      const { previewScroll }: typeof import('../src/container-host/host.js') = await import(
        hostModule
      );
      const store = new Store();
      const id = asNodeId('surface');
      store.registerNode(createNode({ id, container: { strategyId: 'probe', config: {} } }));
      const strategy: import('../src/layout-types.js').LayoutStrategy = {
        name: 'probe',
        layout({ pointer: point }) {
          pointer = point ?? null;
          return { placements: new Map(), affordances: [] };
        },
      };
      let pointer: import('../src/space.js').LayoutPoint | null = null;
      const host = new ContainerHost(store, id, new Map([['probe', strategy]]));
      host.setViewport({ w: 200, h: 200 });
      const surface = document.createElement('div');
      surface.className = 'adopted-surface';
      surface.style.cssText = 'width:200px;height:100px;overflow:auto;position:fixed;top:0;left:0';
      const css = '.adopted-surface {padding:0 10px;border:0}';
      const oldStylesheet = document.createElement('style');
      oldStylesheet.textContent = css;
      document.head.append(oldStylesheet);
      document.body.append(surface);
      host.observeScroll(surface);
      host.observePointer(surface);
      const readings: Node[] = [];
      const stopPreview = host[previewScroll](surface, (scroller) => readings.push(scroller));
      surface.dispatchEvent(
        new PointerEvent('pointermove', { clientX: 25, clientY: 25, pointerId: 1 }),
      );
      host.layout();
      const before = pointer !== null;
      const frame = document.body.appendChild(document.createElement('iframe'));
      const adopted = frame.contentDocument!;
      const sheet = adopted.createElement('style');
      sheet.textContent = css;
      adopted.head.append(sheet);
      adopted.body.append(surface);
      await new Promise(requestAnimationFrame);
      const originalClip = host.layout().visible.w;
      sheet.textContent = '.adopted-surface {padding:0;border:solid black;border-width:0 10px}';
      await new Promise(requestAnimationFrame);
      const newClip = host.layout().visible.w;
      document.dispatchEvent(new Event('scroll'));
      adopted.dispatchEvent(new Event('scroll'));
      window.dispatchEvent(new Event('blur'));
      host.layout();
      const afterOldBlur = pointer !== null;
      frame.contentWindow!.dispatchEvent(new Event('blur'));
      host.layout();
      const afterNewBlur = pointer !== null;
      stopPreview();
      host.destroy();
      frame.remove();
      oldStylesheet.remove();
      return {
        before,
        previewInNewDocument: readings.length === 1 && readings[0] === adopted,
        afterOldBlur,
        afterNewBlur,
        originalClip,
        newClip,
      };
    },
    {
      entry: measurementSource,
      hostModule: measurementSource.replace('index.ts', 'container-host/host.ts'),
    },
  );
  expect(result).toEqual({
    before: true,
    previewInNewDocument: true,
    afterOldBlur: true,
    afterNewBlur: false,
    originalClip: 220,
    newClip: 200,
  });
});

test('remeasures intrinsic, inline and clip geometry after external DOM changes', async ({
  page,
}) => {
  await page.goto('/');
  const result = await page.evaluate(async (source) => {
    const { asNodeId, ContainerHost, Store }: typeof import('../src/index.js') = await import(
      source
    );
    const fixture = document.createElement('section');
    fixture.innerHTML = `
      <style>
        .toggle.wide + .measured { letter-spacing: 4px }
        .toggle[data-wide] + .measured { letter-spacing: 8px }
        .measured { width: 50px; height: 20px; white-space: nowrap; font: 12px monospace }
        .line { width: 140px; height: 80px; font: 16px/20px monospace }
        .line span { background: yellow }
        .clip { width: 200px; height: 100px; overflow: auto; padding: 0 10px; border: 0 }
        [data-compact] > .clip, .clip[data-compact] { padding: 0; border-width: 0 10px; border-style: solid }
      </style>
      <div class="toggle"></div><div class="measured">long text</div>
      <div class="line">x <span>some text</span></div>
      <div class="clip-parent"><div class="clip"></div></div>
    `;
    document.body.append(fixture);
    const width = asNodeId('width');
    const inline = asNodeId('inline');
    const host = new ContainerHost(new Store(), asNodeId('parent'), new Map());
    host.setViewport({ w: 400, h: 200 });
    host.observeNatural(width, fixture.querySelector('.measured')!, undefined, {
      width: 'max-content',
    });
    host.observeNatural(inline, fixture.querySelector('span')!);
    host.observeScroll(fixture.querySelector('.clip')!);
    const read = () => ({
      width: host.naturalSize(width)?.w,
      height: host.naturalSize(inline)?.h,
      clip: host.layout().visible.w,
    });
    for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
    const before = read();
    fixture.querySelector('.toggle')!.classList.add('wide');
    (fixture.querySelector('.line')!.firstChild as Text).data = 'adjacent ';
    fixture.querySelector('.clip-parent')!.setAttribute('data-compact', '');
    for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
    const after = read();
    fixture.querySelector('.toggle')!.setAttribute('data-wide', '');
    fixture.querySelector('.clip-parent')!.removeAttribute('data-compact');
    for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
    const fromSiblingAttribute = read();
    fixture.querySelector('.clip')!.setAttribute('data-compact', '');
    for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
    const fromOwnClipAttribute = read();
    host.destroy();
    fixture.remove();
    return { before, after, fromSiblingAttribute, fromOwnClipAttribute };
  }, measurementSource);
  expect(result.after.width).toBeGreaterThan(result.before.width!);
  expect(result.after.height).toBeGreaterThan(result.before.height!);
  expect(result.before.clip).toBe(220);
  expect(result.after.clip).toBe(200);
  expect(result.fromSiblingAttribute.width).toBeGreaterThan(result.after.width!);
  expect(result.fromSiblingAttribute.clip).toBe(220);
  expect(result.fromOwnClipAttribute.clip).toBe(200);
});
