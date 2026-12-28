import { expect, type Page, test } from '@playwright/test';
import { boxOf, centerOf, openStory, settledBox } from './fixtures.js';

const STORY = 'exotic--board--duel-board';

const card = (page: Page, id: string) => page.getByTestId(`xb-card-${id}`);
const band = (page: Page, id: string) => page.getByTestId(`xb-band-${id}`);

/** Which band a card is in, read off the container that rendered it.
 *
 *  Structural rather than geometric: the hand draws on a surface spanning the
 *  whole board, so a hand card's center sits inside every band's box and a
 *  hit-test answers whichever one it checks first. */
async function bandUnder(page: Page, cardId: string): Promise<string | null> {
  return page.evaluate((id) => {
    const el = document.querySelector(`[data-testid="xb-card-${id}"]`);
    return el?.closest('[data-node-container]')?.getAttribute('data-node-container') ?? null;
  }, cardId);
}

/** Turn every land on your side, so the hand is affordable.
 *
 *  A costed card dropped with no mana is refused — the board is a game, not a
 *  free-move surface — so a spec about where a card lands has to pay for it
 *  first. What each card costs moves with the pool, so this pays the maximum
 *  rather than naming a number.
 *
 *  Dispatched in the page, as `draw` is: each Playwright click waits out an
 *  actionability check that took 1–2s per land on CI's WebKit. Turning a land
 *  by click is asserted where it is the subject. */
async function tapAllLands(page: Page): Promise<number> {
  await page.evaluate(() => {
    for (const el of document.querySelectorAll('[data-testid^="xb-card-your-land-"]')) {
      (el as HTMLButtonElement).click();
    }
  });
  return Number(await page.getByTestId('xb-mana-total').innerText());
}

/** Draw `n` cards.
 *
 *  Dispatched in the page rather than as `n` Playwright clicks: each click
 *  re-fans a hand that grows every time, and the actionability wait in front
 *  of it costs more with every card on the surface — thirty of them ran past
 *  the 30s test budget on WebKit in CI. The button's own behavior is asserted
 *  where it is the subject; here drawing is setup. */
async function draw(page: Page, n: number): Promise<void> {
  await page.getByTestId('xb-draw').evaluate((el, times) => {
    for (let i = 0; i < times; i++) (el as HTMLButtonElement).click();
  }, n);
}

/** A unit on your field, which is the only thing an aura can be played onto:
 *  only a unit is a container, and what the deal puts first is whatever the
 *  pool handed it. */
async function unitOnField(page: Page): Promise<string> {
  const id = await page.evaluate(() => {
    for (const el of document.querySelectorAll('[data-testid^="xb-card-your-field-"]')) {
      if (el.getAttribute('data-kind') === 'unit') {
        return (el.getAttribute('data-testid') ?? '').replace('xb-card-', '');
      }
    }
    return null;
  });
  if (!id) throw new Error('no unit on your field to enchant');
  return id;
}

/** A hand card of this kind, by id. Hunting for one rather than naming a slot:
 *  what the deal puts third moves whenever the pool changes. */
async function handCardOfKind(page: Page, kind: string): Promise<string> {
  const id = await page.evaluate((k) => {
    for (const el of document.querySelectorAll('[data-testid^="xb-card-your-hand-"]')) {
      if (el.getAttribute('data-kind') === k) {
        return (el.getAttribute('data-testid') ?? '').replace('xb-card-', '');
      }
    }
    return null;
  }, kind);
  if (!id) throw new Error(`no ${kind} in the opening hand`);
  return id;
}

/**
 * A hand card this much mana can pay for that a row will actually take.
 *
 * Defaults to a unit, because the row it is being played into takes units:
 * every other kind belongs somewhere else and a row refuses it, which reads
 * as a failure to pay rather than the refusal it is.
 */
async function affordableInHand(
  page: Page,
  mana: number,
  kind = 'unit',
): Promise<{ id: string; cost: number }> {
  const found = await page.evaluate(
    ({ budget, want }) => {
      for (const el of document.querySelectorAll('[data-testid^="xb-card-your-hand-"]')) {
        if (el.getAttribute('data-kind') !== want) continue;
        const cost = Number(el.querySelector('.xb-card__pips')?.textContent ?? '0');
        if (cost > 0 && cost <= budget) {
          return { id: (el.getAttribute('data-testid') ?? '').replace('xb-card-', ''), cost };
        }
      }
      return null;
    },
    { budget: mana, want: kind },
  );
  if (!found) throw new Error(`no ${kind} in hand costs ${mana} or less`);
  return found;
}

/**
 * Put the cursor on this card and leave it there, pressable.
 *
 * Not a point computed once and moved to: the hand re-lays out on every
 * pointermove, so `swell` shifts the fan while the cursor is travelling and
 * the card measured is not the card underneath when the button goes down. It
 * settles instead — move, look at what is actually under the cursor, move
 * again — which is what a hand does too.
 *
 * The scan itself cannot use the card's centre, which the fan puts under the
 * next card, nor its bounding box's edges, which `bow` rotates out from under
 * the pointer. Only the browser can say where the card really is.
 */
async function hoverCard(page: Page, cardId: string): Promise<{ x: number; y: number }> {
  const spot = (id: string) =>
    page.evaluate((cid) => {
      const el = document.querySelector(`[data-testid="xb-card-${cid}"]`);
      if (!el) return null;
      const b = el.getBoundingClientRect();
      for (const fy of [0.5, 0.35, 0.65, 0.25, 0.75, 0.45, 0.55]) {
        for (let fx = 0.04; fx < 0.99; fx += 0.02) {
          const x = b.x + b.width * fx;
          const y = b.y + b.height * fy;
          if (el.contains(document.elementFromPoint(x, y))) return { x, y };
        }
      }
      return null;
    }, id);

  // Park the cursor off the board first. A card held up in the hand is 500px
  // tall and takes its own clicks, so it covers the table it is being played
  // onto — leaving the pointer where the last drop ended hides whatever is
  // under it. A real cursor arrives from somewhere else too.
  await page.mouse.move(4, 4);
  let at = await spot(cardId);
  if (!at) throw new Error(`no pressable point on ${cardId}`);
  for (let i = 0; i < 8; i++) {
    await page.mouse.move(at.x, at.y);
    const settled = await page.evaluate(
      ({ cid, x, y }) => {
        const el = document.querySelector(`[data-testid="xb-card-${cid}"]`);
        return !!el && el.contains(document.elementFromPoint(x, y));
      },
      { cid: cardId, x: at.x, y: at.y },
    );
    if (settled) return at;
    const next = await spot(cardId);
    if (!next) throw new Error(`${cardId} moved out from under the cursor`);
    at = next;
  }
  throw new Error(`${cardId} never settled under the cursor`);
}

/** Drag `from` onto the middle of `to`, in steps so the hit-test samples. */
async function dragOnto(page: Page, cardId: string, bandId: string): Promise<void> {
  // The hand's drop target is the dock at the bottom of its surface, not the
  // surface, which spans the whole board and would aim this at the table.
  const dst = centerOf(
    await settledBox(
      bandId === 'your-hand' ? page.getByTestId('xb-hand-dock') : band(page, bandId),
    ),
  );
  await hoverCard(page, cardId);
  await page.mouse.down();
  await page.mouse.move(dst.x, dst.y, { steps: 8 });
  await page.mouse.up();
}

async function openBoard(page: Page): Promise<void> {
  await openStory(page, STORY);
  // Blurred card shadows stall pointer input on GPU-less browser workers.
  // They do not move a box or change its hit region.
  await page.addStyleTag({
    content: '.xb-root *, .xb-root *::before, .xb-root *::after { box-shadow: none !important; }',
  });
}

test.describe('duel board', () => {
  // The foil sheen's animation costs ~100ms of input latency per move on CI's
  // GPU-less Linux WebKit and nothing on a Mac; reduced motion stops it.
  test.use({ reducedMotion: 'reduce' });

  test.beforeEach(({ page }) => openBoard(page));

  test('renders both halves of the table', async ({ page }) => {
    await expect(band(page, 'your-hand')).toBeVisible();
    await expect(band(page, 'opp-field')).toBeVisible();
    await expect(page.getByTestId('xb-pile-graveyard')).toBeVisible();
  });

  test('the hand dock starts below the land row', async ({ page }) => {
    const lands = await settledBox(band(page, 'your-land'));
    const dock = await settledBox(page.getByTestId('xb-hand-dock'));
    expect(dock.y).toBeGreaterThanOrEqual(lands.y + lands.h - 0.5);
  });

  test('the library retains every card not dealt to an opening band', async ({ page }) => {
    const library = page.getByTestId('xb-pile-library');
    await expect(library).toContainText('299');
    await draw(page, 3);
    await expect(library).toContainText('296');
  });

  test('the table recedes: a far band draws its cards smaller than a near one', async ({
    page,
  }) => {
    await expect
      .poll(async () => {
        const far = await boxOf(card(page, 'opp-field-0'));
        const near = await boxOf(card(page, 'your-field-0'));
        return far.w - near.w;
      })
      .toBeLessThan(0);
  });

  // The test the CSS approach fails: under a transformed parent the drop
  // resolves against an inflated bounding box and lands in the wrong band.
  test('a card dropped on a band lands in the band under the cursor', async ({ page }) => {
    const mana = await tapAllLands(page);
    const { id } = await affordableInHand(page, mana);
    await dragOnto(page, id, 'your-field');
    await expect.poll(() => bandUnder(page, id)).toBe('your-field');
  });

  test('a card can be dragged back to the hand', async ({ page }) => {
    const mana = await tapAllLands(page);
    const { id } = await affordableInHand(page, mana);
    await dragOnto(page, id, 'your-land');
    await expect.poll(() => bandUnder(page, id)).toBe('your-land');
    await dragOnto(page, id, 'your-hand');
    await expect.poll(() => bandUnder(page, id)).toBe('your-hand');
  });

  test("the opponent's half refuses your cards", async ({ page }) => {
    await tapAllLands(page);
    await dragOnto(page, 'your-hand-2', 'opp-field');
    await expect.poll(() => bandUnder(page, 'your-hand-2')).toBe('your-hand');
  });

  test('the pile rail refuses cards; they belong in bands', async ({ page }) => {
    const rail = centerOf(await settledBox(page.getByTestId('xb-pile-graveyard')));
    const src = centerOf(await settledBox(card(page, 'your-hand-2')));
    await page.mouse.move(src.x, src.y);
    await page.mouse.down();
    await page.mouse.move(rail.x, rail.y, { steps: 8 });
    await page.mouse.up();
    await expect.poll(() => bandUnder(page, 'your-hand-2')).toBe('your-hand');
  });

  test('an overflowing hand does not accept a card over the pile rail', async ({ page }) => {
    await draw(page, 30);
    const id = 'your-field-0';
    await hoverCard(page, id);
    const dock = await settledBox(page.getByTestId('xb-hand-dock'));
    const rail = await settledBox(page.locator('.xb-rail'));
    await page.mouse.down();
    await page.mouse.move(rail.x + rail.w / 2, dock.y + dock.h / 2, { steps: 8 });
    await page.mouse.up();
    await expect.poll(() => bandUnder(page, id)).toBe('your-field');
  });

  test('a turned card swaps its footprint rather than growing square', async ({ page }) => {
    const before = await settledBox(card(page, 'your-field-0'));
    await card(page, 'your-field-0').click();
    await expect(card(page, 'your-field-0')).toHaveAttribute('data-tapped', 'true');

    // The extents swap: the same card lying down, not a card reflowed into a
    // wide box and not the square the cross-axis stretch used to produce.
    // Polled to the end value rather than measured once past the start one:
    // the turn is animated, and a card caught at 80° has a box wider than
    // either extent (`w·cosθ + h·sinθ`), which is a frame, not a footprint.
    await expect
      .poll(async () => (await boxOf(card(page, 'your-field-0'))).w)
      .toBeCloseTo(before.h, 0);
    await expect
      .poll(async () => (await boxOf(card(page, 'your-field-0'))).h)
      .toBeCloseTo(before.w, 0);
  });

  test('the card keeps its own size and is rotated to lie down', async ({ page }) => {
    await card(page, 'your-field-0').click();
    await expect(card(page, 'your-field-0')).toHaveAttribute('data-tapped', 'true');
    // The positioned pane retains its portrait size and rotates within the
    // wider footprint that its band reserved.
    const wrapper = card(page, 'your-field-0').locator(
      'xpath=ancestor::*[@data-node="your-field-0"][1]',
    );
    await expect(wrapper).toHaveCSS('transform', /^matrix\(/);
    const { width, height } = await wrapper.evaluate((el) => ({
      width: Number.parseFloat(getComputedStyle(el).width),
      height: Number.parseFloat(getComputedStyle(el).height),
    }));
    expect(width).toBeLessThan(height);
  });

  test('the band reflows around a turn as it happens', async ({ page }) => {
    const before = await settledBox(card(page, 'your-land-1'));
    await card(page, 'your-land-0').click();
    // The neighbor slides over by the width the turn added, rather than being
    // overlapped by a card that grew outside its slot.
    await expect
      .poll(async () => (await boxOf(card(page, 'your-land-1'))).x)
      .toBeGreaterThan(before.x);
  });

  test('a turn can be undone by turning it back', async ({ page }) => {
    const upright = await settledBox(card(page, 'your-field-0'));
    await card(page, 'your-field-0').click();
    await expect(card(page, 'your-field-0')).toHaveAttribute('data-tapped', 'true');
    await card(page, 'your-field-0').click();
    await expect(card(page, 'your-field-0')).not.toHaveAttribute('data-tapped', 'true');
    await expect
      .poll(async () => Math.round((await boxOf(card(page, 'your-field-0'))).w))
      .toBe(Math.round(upright.w));
  });

  test('every card on the table is drawn to the same shape', async ({ page }) => {
    await expect(card(page, 'your-field-0')).toBeVisible();
    const ratios = await page.evaluate(() =>
      [...document.querySelectorAll('.xb-card-drag')]
        .map((el) => {
          const r = el.getBoundingClientRect();
          return r.height > 0 ? r.width / r.height : 0;
        })
        .filter((v) => v > 0),
    );
    expect(ratios.length).toBeGreaterThan(8);
    for (const r of ratios) expect(r).toBeCloseTo(ratios[0]!, 2);
  });

  test('no band draws its cards taller than itself', async ({ page }) => {
    const overflowing = await page.evaluate(() =>
      [...document.querySelectorAll('[data-testid^="xb-band-"]')]
        .map((b) => {
          const box = b.getBoundingClientRect();
          const tallest = Math.max(
            0,
            ...[...b.querySelectorAll('.xb-card-drag')].map(
              (c) => c.getBoundingClientRect().height,
            ),
          );
          return { id: b.getAttribute('data-testid'), band: box.height, card: tallest };
        })
        .filter((r) => r.card > r.band + 1),
    );
    expect(overflowing).toEqual([]);
  });

  test('the hand parts under the pointer', async ({ page }) => {
    const still = await settledBox(card(page, 'your-hand-3'));
    await page.mouse.move(centerOf(still).x, centerOf(still).y);
    await expect.poll(async () => (await boxOf(card(page, 'your-hand-3'))).y).toBeLessThan(still.y);
  });

  test('a dealt hand fans in order, each card clear of the one before', async ({ page }) => {
    const boxes = await handBoxes(page);
    expect(boxes.length).toBeGreaterThan(4);
    for (let i = 1; i < boxes.length; i++) {
      // Each card starts after the last one did, and leaves enough of it to
      // click: the step is the fan's, not zero and not the full card.
      const step = boxes[i]!.x - boxes[i - 1]!.x;
      expect(step).toBeGreaterThan(8);
      expect(step).toBeLessThanOrEqual(boxes[i - 1]!.w + 1);
    }
  });

  test('the hand fans rather than shrinking once it outgrows the band', async ({ page }) => {
    const before = await handBoxes(page);
    await draw(page, 12);

    await expect.poll(async () => (await handBoxes(page)).length).toBeGreaterThan(before.length);
    // The next card now starts before this one ends, and full size is kept.
    await expect
      .poll(async () => {
        const after = await handBoxes(page);
        return after[1]!.x - (after[0]!.x + after[0]!.w);
      })
      .toBeLessThan(0);
    expect((await handBoxes(page))[1]!.w).toBeCloseTo(before[1]!.w, 0);
  });

  test('the hand scrolls once fanning runs out of room', async ({ page }) => {
    const scroller = page.getByTestId('xb-hand-surface');
    const fits = async () =>
      scroller.evaluate((el) => ({ client: el.clientWidth, scroll: el.scrollWidth }));

    // Rotated cards can overhang the opening hand. Drawing should increase
    // the scroll range once there is no room to fan the new cards.
    const dealt = await fits();
    const initialOverflow = dealt.scroll - dealt.client;
    await draw(page, 30);

    // Past the peek floor the row reports overflow, and the wrapper grows.
    await expect
      .poll(async () => {
        const full = await fits();
        return full.scroll - full.client;
      })
      .toBeGreaterThan(initialOverflow);

    // And it really scrolls, rather than reporting an extent nothing reaches.
    await scroller.evaluate((el) => {
      el.scrollLeft = el.scrollWidth;
    });
    expect(await scroller.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
  });

  // The swell lifts a card above the hand and can push the first one past its
  // left edge. The lift's top margin is pinned off, so it must not scroll the
  // surface; the left margin comes and goes, and must leave the scroll where
  // the hand had it — including at the far end, where the browser clamps.
  test('sweeping across the hand leaves its scroll where it was', async ({ page }) => {
    const scroller = page.getByTestId('xb-hand-surface');
    await scroller.evaluate((el) => {
      const seen = { maxTop: 0 };
      (window as unknown as { __seen: typeof seen }).__seen = seen;
      el.addEventListener('scroll', () => {
        seen.maxTop = Math.max(seen.maxTop, el.scrollTop);
      });
    });
    const sweep = async () => {
      const dock = await settledBox(page.getByTestId('xb-hand-dock'));
      const y = dock.y + dock.h - 60;
      await page.mouse.move(dock.x + 8, y);
      await page.mouse.move(dock.x + dock.w - 8, y, { steps: 24 });
      await page.mouse.move(4, 4);
    };

    await sweep();
    await draw(page, 30);
    await expect
      .poll(() => scroller.evaluate((el) => el.scrollWidth - el.clientWidth))
      .toBeGreaterThan(0);
    const start = await scroller.evaluate((el) => {
      el.scrollLeft = el.scrollWidth;
      return el.scrollLeft;
    });
    await sweep();

    await expect.poll(() => scroller.evaluate((el) => el.scrollLeft)).toBeCloseTo(start, 0);
    expect(
      await page.evaluate(() => (window as unknown as { __seen: { maxTop: number } }).__seen),
    ).toEqual({ maxTop: 0 });
  });

  test('drawing never stops, because the hand is no longer capped', async ({ page }) => {
    await draw(page, 30);
    await expect(page.getByTestId('xb-draw')).toBeEnabled();
    await expect(page.getByTestId('xb-draw')).toHaveText('Draw');
  });

  test('a magnified card stays inside the surface it is drawn on', async ({ page }) => {
    await draw(page, 20);
    // Aim at the row the cards rest in, not the middle of the surface — the
    // surface is the whole board and its centre is well above the hand.
    const box = await settledBox(page.getByTestId('xb-hand-dock'));
    await page.mouse.move(box.x + box.w / 2, box.y + box.h - 40, { steps: 20 });

    const measure = () =>
      page.evaluate(() => {
        const el = document.querySelector('[data-testid="xb-hand-surface"]') as HTMLElement;
        const b = el.getBoundingClientRect();
        let over = 0;
        let tallest = 0;
        for (const c of document.querySelectorAll(
          '[data-testid="xb-hand-surface"] .xb-card-drag',
        )) {
          const r = c.getBoundingClientRect();
          over = Math.max(over, b.top - r.top, r.bottom - b.bottom);
          tallest = Math.max(tallest, r.height);
        }
        return { over, tallest, rest: el.clientHeight };
      });

    // Something under the cursor really did grow, and the band still holds it:
    // a scroller cannot spill on its cross axis, so this has to fit by sizing.
    await expect
      .poll(async () => {
        const out = await measure();
        return out.tallest - out.rest * 0.55;
      })
      .toBeGreaterThan(0);
    expect((await measure()).over).toBeLessThanOrEqual(1);
  });

  test('a magnified card stays up while the pointer is on its face above the dock', async ({
    page,
  }) => {
    const held = card(page, 'your-hand-3');
    const at = await hoverCard(page, 'your-hand-3');
    const face = await settledBox(held);
    const dock = await settledBox(page.getByTestId('xb-hand-dock'));
    const title = { x: at.x, y: face.y + face.h * 0.15 };
    expect(title.y).toBeLessThan(dock.y);
    await page.mouse.move(title.x, title.y, { steps: 10 });
    expect((await settledBox(held)).h).toBeCloseTo(face.h, 0);

    await page.mouse.move(4, 4);
    await expect.poll(async () => (await boxOf(held)).h).toBeLessThan(face.h * 0.6);
  });

  test('turning a land pays mana, and turning it back takes it away', async ({ page }) => {
    const total = page.getByTestId('xb-mana-total');
    await expect(total).toHaveText('0');
    await card(page, 'your-land-0').click();
    await expect(total).toHaveText('1');
    await card(page, 'your-land-1').click();
    await expect(total).toHaveText('2');
    await expect(card(page, 'your-land-0')).toHaveAttribute('data-tapped', 'true');
    await card(page, 'your-land-0').click();
    await expect(total).toHaveText('1');
  });

  test('a tapped land contributes in Your lands and remembers an unspent tap across moves', async ({
    page,
  }) => {
    const handLand = card(page, await handCardOfKind(page, 'land'));
    await expect(handLand.locator('.xb-card__rules')).toContainText('Turn for one in Your lands.');
    const id = 'your-land-0';
    const land = card(page, id);
    const total = page.getByTestId('xb-mana-total');
    await land.press('Enter');
    await expect(land).toHaveAttribute('data-tapped', 'true');
    await expect(total).toHaveText('1');
    await dragOnto(page, id, 'your-field');
    await expect.poll(() => bandUnder(page, id)).toBe('your-field');
    await expect(total).toHaveText('0');
    await expect(land).toHaveAttribute('data-tapped', 'true');
    await dragOnto(page, id, 'your-land');
    await expect.poll(() => bandUnder(page, id)).toBe('your-land');
    await expect(total).toHaveText('1');
  });

  test('two fast clicks toggle a land back before the turn completes', async ({ page }) => {
    await card(page, 'your-land-0').evaluate((button) => {
      (button as HTMLButtonElement).click();
      (button as HTMLButtonElement).click();
    });
    await expect(page.getByTestId('xb-mana-total')).toHaveText('0');
    await expect(card(page, 'your-land-0')).toHaveAttribute('aria-pressed', 'false');
  });

  test('a costed unit cannot leave the hand without mana', async ({ page }) => {
    const { id } = await affordableInHand(page, 100);
    await dragOnto(page, id, 'your-field');
    await expect.poll(() => bandUnder(page, id)).toBe('your-hand');
    await expect(page.getByTestId('xb-mana-total')).toHaveText('0');
  });

  test('playing a card from hand spends its cost', async ({ page }) => {
    const before = await tapAllLands(page);
    const { id, cost } = await affordableInHand(page, before);
    await expect(card(page, id).locator('.xb-card__pips')).toHaveAttribute(
      'title',
      `Pay ${cost} mana of any type`,
    );
    await dragOnto(page, id, 'your-field');
    await expect.poll(() => bandUnder(page, id)).toBe('your-field');
    await expect
      .poll(async () => Number(await page.getByTestId('xb-mana-total').innerText()))
      .toBe(before - cost);
  });

  test('an aura is played onto a unit, not into a row', async ({ page }) => {
    await tapAllLands(page);
    const auraId = await handCardOfKind(page, 'aura');
    const hostId = await unitOnField(page);
    const aura = card(page, auraId);
    await aura.evaluate((el: HTMLButtonElement) => el.click());
    await expect(aura).toHaveAttribute('aria-pressed', 'true');
    await hoverCard(page, auraId);
    // Measured with the cursor already on the aura: picking the host up front
    // reads a box the held card was covering, and the drag lands beside it.
    const host = centerOf(await settledBox(card(page, hostId)));
    await page.mouse.down();
    await page.mouse.move(host.x, host.y, { steps: 8 });
    await expect(band(page, 'opp-field').locator('.xb-card__auras--live')).toHaveCount(0);
    const auraSlot = card(page, hostId).locator('xpath=..').locator('.xb-card__auras--live');
    await expect(auraSlot).toHaveCount(1);
    const currentHost = centerOf(await settledBox(auraSlot));
    await page.mouse.move(currentHost.x + 2, currentHost.y, { steps: 2 });
    const incoming = card(page, hostId)
      .locator('xpath=..')
      .locator(`[data-node="${auraId}"][data-preview-source="true"]`);
    await expect(incoming).toHaveCSS('width', '20px');
    await expect(incoming).toHaveCSS('height', '26px');
    await page.mouse.up();

    // It now belongs to the creature, and is drawn as a tab rather than a card.
    const auraTab = page.getByTestId(`xb-aura-${auraId}`);
    await expect(auraTab).toBeVisible();
    const enclosingGrips = auraTab.locator('xpath=ancestor::*[@data-windease-touch-scroll="hold"]');
    await expect(enclosingGrips).toHaveCount(2);
    await auraTab.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('xb-lightbox')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('xb-lightbox')).toHaveCount(0);
    await expect(auraTab).toBeFocused();
    // It is inside the creature's own box, not the row's.
    const onHost = await page.evaluate(
      ({ id, on }) => {
        const tab = document.querySelector(`[data-testid="xb-aura-${id}"]`);
        const host = document.querySelector(`[data-node="${on}"]`);
        return !!tab && !!host && host.contains(tab);
      },
      { id: auraId, on: hostId },
    );
    expect(onHost).toBe(true);

    // And it is no longer a card in the hand.
    await expect(page.getByTestId(`xb-card-${auraId}`)).toHaveCount(0);

    const tab = centerOf(await settledBox(page.getByTestId(`xb-aura-${auraId}`)));
    const dock = centerOf(await settledBox(page.getByTestId('xb-hand-dock')));
    await page.mouse.move(tab.x, tab.y);
    await page.mouse.down();
    await page.mouse.move(dock.x, dock.y, { steps: 8 });
    await expect(auraTab).toBeFocused();
    await page.keyboard.press('Escape');
    await page.mouse.up();
    await expect(auraTab).toBeFocused();

    await page.mouse.move(tab.x, tab.y);
    await page.mouse.down();
    await page.mouse.move(dock.x, dock.y, { steps: 8 });
    const returned = page
      .getByTestId('xb-hand-surface')
      .locator(`[data-node="${auraId}"][data-preview-source="true"]`);
    await expect.poll(async () => (await boxOf(returned)).w).toBeGreaterThan(60);
    await page.mouse.up();
    await expect.poll(() => bandUnder(page, auraId)).toBe('your-hand');
    await expect.poll(() => bandUnder(page, hostId)).toBe('your-field');
  });

  test('a drag elsewhere leaves a scrolled aura row where it was', async ({ page }) => {
    // One aura to attach and another to drag.
    const auras = page.locator('[data-testid="xb-hand-surface"] [data-kind="aura"]');
    for (let i = 0; i < 20 && (await auras.count()) < 2; i++) await draw(page, 1);
    await tapAllLands(page);
    const attached = await handCardOfKind(page, 'aura');
    const hostId = await unitOnField(page);
    await hoverCard(page, attached);
    const host = centerOf(await settledBox(card(page, hostId)));
    await page.mouse.down();
    await page.mouse.move(host.x, host.y, { steps: 8 });
    await page.mouse.up();
    await expect(page.getByTestId(`xb-aura-${attached}`)).toBeVisible();

    // Narrow enough that even one tab scrolls.
    await page.addStyleTag({ content: '.xb-card__auras--resting { right: auto; width: 8px; }' });
    const row = card(page, hostId).locator('xpath=..').locator('.xb-card__auras--resting');
    await row.evaluate((el) => {
      el.scrollLeft = 9;
    });
    await expect.poll(() => row.evaluate((el) => el.scrollLeft)).toBe(9);

    const other = (await auras.first().getAttribute('data-testid')) ?? '';
    await hoverCard(page, other.replace('xb-card-', ''));
    await page.mouse.down();
    await page.mouse.move(4, 4, { steps: 4 });
    await expect(row).toHaveCount(1);
    expect(await row.evaluate((el) => el.scrollLeft)).toBe(9);
    await page.keyboard.press('Escape');
    await page.mouse.up();
    await expect(row).toHaveCount(1);
    expect(await row.evaluate((el) => el.scrollLeft)).toBe(9);
  });

  test('a unit does not swallow a drop meant for the row it stands in', async ({ page }) => {
    // The aura slot is only a target while an aura is in the air; a unit
    // dropped onto an occupied row must still reach the row.
    const mana = await tapAllLands(page);
    const { id } = await affordableInHand(page, mana);
    await dragOnto(page, id, 'your-field');
    await expect.poll(() => bandUnder(page, id)).toBe('your-field');
  });

  test('attached aura tabs stay inside the printed frame when their host swells in hand', async ({
    page,
  }) => {
    await tapAllLands(page);
    const auraId = await handCardOfKind(page, 'aura');
    const hostId = await unitOnField(page);
    await hoverCard(page, auraId);
    const target = centerOf(await settledBox(card(page, hostId)));
    await page.mouse.down();
    await page.mouse.move(target.x, target.y, { steps: 8 });
    await page.mouse.up();
    await expect(page.getByTestId(`xb-aura-${auraId}`)).toBeVisible();
    await dragOnto(page, hostId, 'your-hand');
    await expect.poll(() => bandUnder(page, hostId)).toBe('your-hand');
    await hoverCard(page, hostId);
    const frame = card(page, hostId).locator('..');
    const dimensions = await frame.evaluate((el) => {
      const face = el.querySelector<HTMLElement>('.xb-card')!;
      const row = el.querySelector<HTMLElement>('.xb-card__auras--resting')!;
      return {
        ratio: face.offsetWidth / face.offsetHeight,
        faceBottom: face.offsetTop + face.offsetHeight,
        auraBottom: row.offsetTop + row.offsetHeight,
      };
    });
    expect(dimensions.ratio).toBeCloseTo(63 / 88, 2);
    expect(dimensions.faceBottom - dimensions.auraBottom).toBeCloseTo(2, 0);
    const crowded = await frame.evaluate((el) => {
      const row = el.querySelector<HTMLElement>('.xb-card__auras--resting')!;
      const first = row.firstElementChild as HTMLElement;
      // Exercise the resting layout with a crowded row of the real tab chrome.
      row.style.width = '84px';
      row.style.setProperty('--xb-aura-intervals', '4');
      const copies = Array.from({ length: 4 }, () => first.cloneNode(true) as HTMLElement);
      row.append(...copies);
      const result = {
        step: copies[0]!.offsetLeft - first.offsetLeft,
        tabWidth: first.offsetWidth,
        rowWidth: row.clientWidth,
        occupied: row.scrollWidth,
      };
      for (const copy of copies) copy.remove();
      row.style.width = '';
      row.style.setProperty('--xb-aura-intervals', '1');
      return result;
    });
    expect(crowded.step).toBeLessThan(crowded.tabWidth);
    expect(crowded.step).toBeGreaterThan(0);
    expect(crowded.occupied).toBe(crowded.rowWidth);
  });

  test('the keyboard can tap and inspect cards through separate controls', async ({ page }) => {
    const land = card(page, 'your-land-0');
    await land.focus();
    await page.keyboard.press('Enter');
    await expect(land).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('Enter');
    await expect(land).toHaveAttribute('aria-pressed', 'false');

    const hand = card(page, 'your-hand-0');
    const inspect = hand.locator('..').getByRole('button', { name: /^Inspect / });
    await inspect.focus();
    await page.keyboard.press('Space');
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(inspect).toBeFocused();
    await page.keyboard.press('Enter');
    await page
      .getByRole('button', { name: 'Close', exact: true })
      .click({ position: { x: 2, y: 2 } });
    await expect(inspect).toBeFocused();
    await expect(hand).toHaveAttribute('aria-pressed', 'false');
  });

  test('the lightbox keeps its card inside a narrow portrait viewport', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 850 });
    const inspect = card(page, 'your-hand-0')
      .locator('..')
      .getByRole('button', { name: /^Inspect / });
    await inspect.press('Enter');
    const frame = page.getByTestId('xb-lightbox-card');
    await expect(frame).toBeVisible();
    const bounds = await settledBox(frame);
    expect(bounds.x).toBeGreaterThanOrEqual(0);
    expect(bounds.x + bounds.w).toBeLessThanOrEqual(320);

    const label = frame.locator('.xb-card__type-label');
    expect(
      await label.evaluate((element) => {
        element.textContent = 'Enchantment — Provision — Legendary';
        const bounds = element.parentElement!.getBoundingClientRect();
        const labelBounds = element.getBoundingClientRect();
        const range = element.ownerDocument.createRange();
        range.selectNodeContents(element);
        return [...range.getClientRects()].every(
          (line) =>
            line.left >= labelBounds.left - 1 &&
            line.right <= labelBounds.right + 1 &&
            line.top >= bounds.top - 1 &&
            line.bottom <= bounds.bottom + 1,
        );
      }),
    ).toBe(true);
  });

  test('keyboard reorder respects the opponent band lock', async ({ page }) => {
    const first = card(page, 'opp-land-0');
    const second = card(page, 'opp-land-1');
    const separation = (await settledBox(second)).x - (await settledBox(first)).x;
    expect(separation).toBeGreaterThan(0);
    await first.locator('xpath=ancestor::*[@data-node][1]').focus();
    await page.keyboard.press('Shift+ArrowRight');
    expect((await settledBox(second)).x - (await settledBox(first)).x).toBeGreaterThan(0);
  });

  test('opponent lands and units leave pointer gestures available to the page', async ({
    page,
  }) => {
    for (const id of ['opp-land-0', 'opp-field-0']) {
      const face = card(page, id);
      await expect
        .poll(() =>
          face.evaluate(
            (el) => el.closest('[data-windease-reorder], [data-windease-drag-handle]') !== null,
          ),
        )
        .toBe(false);
    }
  });

  test('right-clicking a card opens it in the lightbox', async ({ page }) => {
    await expect(page.getByTestId('xb-lightbox')).toHaveCount(0);
    await card(page, 'your-hand-0').click({ button: 'right' });
    await expect(page.getByTestId('xb-lightbox-card')).toBeVisible();

    // The big card is the same card.
    const name = await page.getByTestId('xb-lightbox-card').locator('.xb-card__name').innerText();
    const onTable = await card(page, 'your-hand-0').locator('.xb-card__name').innerText();
    expect(name).toBe(onTable);

    await page.keyboard.press('Tab');
    const dialog = page.getByTestId('xb-lightbox');
    await expect
      .poll(() =>
        dialog.evaluate(
          (el) => el.contains(document.activeElement) || document.activeElement === document.body,
        ),
      )
      .toBe(true);
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('xb-lightbox')).toHaveCount(0);
  });

  test('every card is drawn to Magic proportions, turned or not', async ({ page }) => {
    await card(page, 'your-land-0').click();
    const ratios = await page.evaluate(() =>
      [...document.querySelectorAll('.xb-card')]
        .filter((el) => (el as HTMLElement).offsetHeight > 0)
        .map((el) => (el as HTMLElement).offsetWidth / (el as HTMLElement).offsetHeight),
    );
    expect(ratios.length).toBeGreaterThan(10);
    for (const r of ratios) expect(r).toBeCloseTo(63 / 88, 1);
  });
});

/** The hand's placement boxes, not the cards': `bow` rotates each card, and a
 *  rotated card's bounding box is wider than the box it was placed in. */
async function handBoxes(page: Page): Promise<Array<{ x: number; w: number }>> {
  return page.evaluate(() =>
    [...document.querySelectorAll('[data-testid="xb-hand-surface"] [data-node]')].map((el) => ({
      x: (el as HTMLElement).offsetLeft,
      w: (el as HTMLElement).offsetWidth,
    })),
  );
}

test.describe('touch card inspection', () => {
  test.use({ hasTouch: true, reducedMotion: 'reduce' });
  test.beforeEach(({ page }) => openBoard(page));

  test('touch hold leaves inspection closed and right-click still opens it', async ({ page }) => {
    const hand = card(page, 'your-hand-0');
    await hand.dispatchEvent('pointerdown', { pointerType: 'touch', pointerId: 7, button: 0 });
    await hand.dispatchEvent('contextmenu', { button: 0 });
    await hand.dispatchEvent('pointercancel', { pointerType: 'touch', pointerId: 7 });
    await expect(page.getByTestId('xb-lightbox')).toHaveCount(0);

    await hand.dispatchEvent('pointerdown', { pointerType: 'mouse', pointerId: 1, button: 2 });
    await hand.dispatchEvent('contextmenu', { button: 2 });
    await expect(page.getByTestId('xb-lightbox-card')).toBeVisible();
  });

  test('a tap can inspect the first fanned card without turning it', async ({ page }) => {
    const hand = card(page, 'your-hand-0');
    const inspect = hand.locator('..').getByRole('button', { name: /^Inspect / });
    const clearsTitle = await hand.evaluate((face) => {
      const title = face.querySelector<HTMLElement>('.xb-card__title')!;
      const inspect = face.parentElement!.querySelector<HTMLElement>('.xb-card__inspect')!;
      return inspect.offsetTop >= title.offsetTop + title.offsetHeight;
    });
    expect(clearsTitle).toBe(true);
    await inspect.tap();
    await expect(page.getByTestId('xb-lightbox-card')).toBeVisible();
    await expect(hand).toHaveAttribute('aria-pressed', 'false');
  });
});
