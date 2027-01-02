import { expect, type Locator, type Page } from '@playwright/test';

/** Ladle serves each story at `?story=<id>`; ids come from `/meta.json`. */
export async function openStory(page: Page, storyId: string): Promise<void> {
  await page.goto(`/?story=${storyId}`);
  // The first layout pass needs a ResizeObserver callback, which lands after
  // paint — waiting on a placed node is what tells us it has run, and is why
  // `goto` needs no readiness option of its own.
  //
  // 30s rather than the 5s default: the first open in a browser process pays
  // for a cold start and a cold Vite transform, which under machine load
  // measured 6.2s on Firefox against 2.8s on Chromium — the whole of this
  // suite's flake history. Every real assertion in these specs keeps the
  // default budget; this is a precondition, not a claim about the library.
  await expect(page.locator('[data-node]').first()).toBeVisible({ timeout: 30_000 });
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * One read, now. Right inside an `expect.poll`, which retries it. Anywhere
 * else the layout may still be arriving, so a read that feeds a gesture or
 * stands as a baseline wants {@link settledBox}.
 */
export async function boxOf(locator: Locator): Promise<Box> {
  const b = await locator.boundingBox();
  if (!b) throw new Error('element has no box');
  return { x: b.x, y: b.y, w: b.width, h: b.height };
}

/**
 * Round a drop point to whole pixels, for a test that asserts where the drop
 * landed. Firefox and WebKit truncate `clientX`/`clientY` to integers while
 * Chromium keeps the fraction, so asking for x.6 puts the drop a pixel apart
 * on two engines and exactly on one. Asking for a whole pixel gets the same
 * point everywhere.
 *
 * Only the drop point. A drag's *start* is left alone: a seam reads the
 * pointer's absolute position, so moving the grab by half a pixel moves the
 * size it writes.
 */
export function dropAt(p: { x: number; y: number }): { x: number; y: number } {
  return { x: Math.round(p.x), y: Math.round(p.y) };
}

/**
 * Press at `from`, move to `to` in steps, release. Stepping matters: a single
 * jump produces one pointermove, which cannot exercise the incremental dx/dy
 * accumulation a real drag depends on.
 *
 * Both ends have to be inside the viewport. Past its edge Playwright's Firefox
 * reports the mouse at (0, -85) with no button down, which rightly cancels a drag,
 * and WebKit can drop the release. To push a pane past an edge, stop just short of
 * the viewport's own: a pane grabbed inside its box still overshoots.
 */
export async function dragMouse(
  page: Page,
  from: { x: number; y: number },
  to: { x: number; y: number },
  steps = 12,
): Promise<void> {
  const view = page.viewportSize();
  for (const p of view ? [from, to] : []) {
    if (view && (p.x < 0 || p.y < 0 || p.x >= view.width || p.y >= view.height))
      throw new Error(
        `drag point (${p.x}, ${p.y}) is outside the ${view.width}×${view.height} viewport`,
      );
  }
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps });
  await page.mouse.up();
}

export function centerOf(b: Box): { x: number; y: number } {
  return { x: b.x + b.w / 2, y: b.y + b.h / 2 };
}

/**
 * The whole box once it holds steady across `holds` consecutive reads. Panes
 * animate between placements (`settleMs`, 150ms by default), so a box read the
 * instant a gesture changes the layout is a frame of that animation rather
 * than the layout — which reads as "the preview did nothing".
 */
export async function settledBox(locator: Locator, holds = 3): Promise<Box> {
  let last = '';
  let streak = 0;
  let box: Box | null = null;
  for (let i = 0; i < 60; i++) {
    const b = await locator.boundingBox();
    const key = b ? [b.x, b.y, b.width, b.height].map(Math.round).join(',') : '';
    if (b) box = { x: b.x, y: b.y, w: b.width, h: b.height };
    streak = key === last && key !== '' ? streak + 1 : 0;
    if (streak >= holds - 1 && box) return box;
    last = key;
    await locator.page().waitForTimeout(40);
  }
  throw new Error(`box never settled (last ${last})`);
}

/**
 * Width once it holds steady across `holds` consecutive reads. A single
 * repeat is not enough: on first paint each container measures itself only
 * when its own ResizeObserver reports, so a parent can sit at a stale width
 * for a beat before a sibling's measurement pushes it to its final value.
 */
export async function settledWidth(locator: Locator, holds = 4): Promise<number> {
  let last = Number.NaN;
  let streak = 0;
  for (let i = 0; i < 60; i++) {
    const b = await locator.boundingBox();
    const w = b ? Math.round(b.width) : Number.NaN;
    streak = w === last && !Number.isNaN(w) ? streak + 1 : 0;
    if (streak >= holds - 1) return w;
    last = w;
    await locator.page().waitForTimeout(60);
  }
  throw new Error(`width never settled (last ${last})`);
}

/**
 * Resolve once `n` animation frames have rendered. A `requestAnimationFrame`
 * callback runs only when the page draws, so under a starved renderer this
 * waits for real frames where a timeout would not.
 */
export function framesRendered(page: Page, n = 2): Promise<void> {
  return page.evaluate(
    (count) =>
      new Promise<void>((resolve) => {
        let left = count;
        const tick = () => (--left <= 0 ? resolve() : requestAnimationFrame(tick));
        requestAnimationFrame(tick);
      }),
    n,
  );
}

/**
 * Resolve once `n` frames in a row have rendered with no change to the page and
 * no animation running. A container that was resized turns its transitions back
 * on two rendered frames later, so on a runner that stops drawing, that write
 * can land after any fixed wait. A page that never goes quiet throws.
 */
export function pageQuiet(page: Page, n = 5, timeoutMs = 5000): Promise<void> {
  return page.evaluate(
    ([frames, timeout]) =>
      new Promise<void>((resolve, reject) => {
        const end = performance.now() + timeout;
        let quiet = 0;
        const watch = new MutationObserver(() => {
          quiet = 0;
        });
        watch.observe(document.body, { subtree: true, attributes: true, childList: true });
        const tick = () => {
          const moving = document.getAnimations().some((a) => a.playState === 'running');
          quiet = moving ? 0 : quiet + 1;
          if (quiet <= frames && performance.now() < end) {
            requestAnimationFrame(tick);
            return;
          }
          watch.disconnect();
          if (quiet > frames) resolve();
          else reject(new Error(`the page was still changing after ${timeout}ms`));
        };
        requestAnimationFrame(tick);
      }),
    [n, timeoutMs] as const,
  );
}

/**
 * Assert that `read` keeps answering `want`: after a gesture, for a thing it
 * must not have moved. Waits for rendered frames first, so a wrong change has
 * started before the first read, then holds for `holdMs` past the settle
 * animation. A single settled read can be taken before a wrong change begins.
 */
export async function expectStill<T>(
  page: Page,
  read: () => Promise<T>,
  want: T,
  holdMs = 300,
): Promise<void> {
  await framesRendered(page);
  const end = Date.now() + holdMs;
  do {
    const got: unknown = await read();
    expect(got).toEqual(want);
    await page.waitForTimeout(40);
  } while (Date.now() < end);
}

/** Presses `key` on `locator` and holds it a moment. WebKit on macOS scrolls by arrow key for as long as the key is down,
 *  so one let go at once, as `press` does by default, scrolls nothing. */
export async function holdKey(locator: Locator, key: string): Promise<void> {
  await locator.press(key, { delay: 250 });
}
