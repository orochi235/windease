import { expect, type Page, test } from '@playwright/test';
import { centerOf, dragMouse, dropAt, openStory, settledBox } from './fixtures.js';

const STORY = 'custom-strategy--placement-keys';

const lanes = (page: Page) => page.getByTestId('lanes').textContent();

async function dragToBoard(page: Page, id: string): Promise<void> {
  const from = centerOf(await settledBox(page.getByTestId(`card-${id}`)));
  const to = centerOf(await settledBox(page.getByTestId('board')));
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y + 100, { steps: 14 });
  await page.mouse.up();
}

test.describe('a custom strategy reading its own placement key', () => {
  test('the drag ghost follows the viewport pointer above a native modal on a transformed body', async ({
    page,
  }) => {
    await openStory(page, STORY);
    await page.locator('.cs-root').evaluate((board) => {
      const modal = document.createElement('dialog');
      board.before(modal);
      modal.append(board);
      modal.showModal();
      document.body.style.transform = 'translateX(40px) scale(0.9)';
    });
    const from = centerOf(await settledBox(page.getByTestId('card-invoice')));
    const to = dropAt(centerOf(await settledBox(page.getByTestId('board'))));
    await expect
      .poll(() =>
        page.evaluate(
          ({ x, y }) =>
            document.elementFromPoint(x, y)?.closest('[data-node]')?.getAttribute('data-node'),
          from,
        ),
      )
      .toBe('invoice');
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 12 });

    const overlay = page.getByTestId('windease-drag-overlay');
    await expect(overlay).toBeVisible();
    await expect(overlay.locator('..')).toHaveAttribute('popover', 'manual');
    await expect(page.locator('[popover]:popover-open')).toHaveCount(1);
    await expect.poll(async () => centerOf(await settledBox(overlay)).x).toBeCloseTo(to.x, 0);
    await expect.poll(async () => centerOf(await settledBox(overlay)).y).toBeCloseTo(to.y, 0);
    await page.mouse.up();
    await expect(overlay).toHaveCount(0);
  });

  test('a drag popover inherits the page color and ignores popover chrome', async ({ page }) => {
    await openStory(page, STORY);
    await page.addStyleTag({
      content: `
      body { color: rgb(245, 245, 245); }
      [popover] { color: black; filter: blur(5px); opacity: 0.5; }
      [popover]::backdrop { background: black; }
    `,
    });
    const from = centerOf(await settledBox(page.getByTestId('card-invoice')));
    const to = centerOf(await settledBox(page.getByTestId('board')));
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 12 });
    const ghost = page.getByTestId('windease-drag-overlay');
    const host = ghost.locator('..');
    await expect(host).toHaveCSS('color', 'rgb(245, 245, 245)');
    await expect(host).toHaveCSS('filter', 'none');
    await expect(host).toHaveCSS('opacity', '1');
    expect(await host.evaluate((el) => getComputedStyle(el, '::backdrop').display)).toBe('none');
    await expect.poll(async () => centerOf(await settledBox(ghost)).x).toBeCloseTo(to.x, 0);
    await page.mouse.up();
    await expect(ghost).toHaveCount(0);
  });

  test('the fallback ghost follows the pointer in a modal beneath a rotated wrapper', async ({
    page,
  }) => {
    await openStory(page, STORY);
    await page.locator('.cs-root').evaluate((board) => {
      const wrapper = document.createElement('div');
      const modal = document.createElement('dialog');
      board.before(wrapper);
      wrapper.append(modal);
      modal.append(board);
      wrapper.style.transform = 'rotate(10deg)';
      wrapper.style.perspective = '400px';
      modal.style.transform = 'translateX(10px)';
      document.addEventListener(
        'beforetoggle',
        (event) => {
          if (event.target instanceof HTMLElement && event.target.hasAttribute('popover'))
            event.preventDefault();
        },
        true,
      );
      modal.showModal();
    });
    const from = centerOf(await settledBox(page.getByTestId('card-invoice')));
    const to = dropAt(centerOf(await settledBox(page.getByTestId('board'))));
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 12 });

    const overlay = page.locator('dialog').getByTestId('windease-drag-overlay');
    await expect(overlay).toBeVisible();
    await expect.poll(async () => centerOf(await settledBox(overlay)).x).toBeCloseTo(to.x, 0);
    await expect.poll(async () => centerOf(await settledBox(overlay)).y).toBeCloseTo(to.y, 0);
    await page.mouse.up();
  });

  test('the drag ghost stays inside the visible page at its edges', async ({ page }) => {
    await openStory(page, STORY);
    const from = centerOf(await settledBox(page.getByTestId('card-invoice')));
    const { width, height } = page.viewportSize()!;
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(width - 2, height - 2, { steps: 12 });
    const overlay = page.getByTestId('windease-drag-overlay');
    const right = async () => ((box) => box.x + box.w)(await settledBox(overlay));
    const bottom = async () => ((box) => box.y + box.h)(await settledBox(overlay));
    await expect.poll(right).toBeCloseTo(width - 8, 0);
    await expect.poll(bottom).toBeCloseTo(height - 8, 0);
    // A classic scrollbar or a pinch zoom narrows this; neither can be produced here.
    await overlay.locator('..').evaluate((host) => {
      host.style.setProperty('--windease-visible-right', '600px');
    });
    await expect.poll(right).toBeCloseTo(592, 0);
    await page.keyboard.press('Escape');
    await page.mouse.up();
  });

  test('a newly opened popover stays beneath the drag ghost', async ({ page }) => {
    await openStory(page, STORY);
    const from = centerOf(await settledBox(page.getByTestId('card-invoice')));
    const to = centerOf(await settledBox(page.getByTestId('board')));
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 12 });
    const overlay = page.getByTestId('windease-drag-overlay');
    await expect(overlay).toBeVisible();
    await overlay.evaluate((ghost) => {
      ghost.style.pointerEvents = 'auto';
      const popover = document.createElement('div');
      popover.setAttribute('popover', 'manual');
      popover.style.cssText = 'position: fixed; inset: 0; width: 100vw; height: 100vh; margin: 0';
      document.body.append(popover);
      popover.showPopover();
    });
    await expect
      .poll(() =>
        page.evaluate(
          ({ x, y }) =>
            Boolean(
              document.elementFromPoint(x, y)?.closest('[data-testid="windease-drag-overlay"]'),
            ),
          to,
        ),
      )
      .toBe(true);
    await page.mouse.up();
  });

  test('the overlay fallback follows the active modal and keeps viewport coordinates', async ({
    page,
  }) => {
    await page.addInitScript(() =>
      Object.defineProperty(HTMLElement.prototype, 'showPopover', { value: undefined }),
    );
    await openStory(page, STORY);
    await page.locator('.cs-root').evaluate((board) => {
      const modal = document.createElement('dialog');
      board.before(modal);
      modal.id = 'primary-modal';
      modal.style.transform = 'translate(30px, 20px) scale(0.9)';
      modal.append(board);
      modal.showModal();
    });
    const from = centerOf(await settledBox(page.getByTestId('card-invoice')));
    const to = dropAt(centerOf(await settledBox(page.getByTestId('board'))));
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 12 });
    const overlay = page.getByTestId('windease-drag-overlay');
    await expect(page.locator('#primary-modal').getByTestId('windease-drag-overlay')).toBeVisible();
    await expect.poll(async () => centerOf(await settledBox(overlay)).x).toBeCloseTo(to.x, 0);
    await expect.poll(async () => centerOf(await settledBox(overlay)).y).toBeCloseTo(to.y, 0);

    await page.evaluate(() => {
      const secondary = document.body.appendChild(document.createElement('dialog'));
      secondary.id = 'secondary-modal';
      secondary.showModal();
      const nonmodal = document.body.appendChild(document.createElement('dialog'));
      nonmodal.show();
      nonmodal.close();
    });
    await expect(
      page.locator('#secondary-modal').getByTestId('windease-drag-overlay'),
    ).toBeVisible();
    await page.locator('#secondary-modal').evaluate((modal) => modal.remove());
    await expect(page.locator('#primary-modal').getByTestId('windease-drag-overlay')).toBeVisible();
    await page.mouse.up();
    await expect(overlay).toHaveCount(0);
  });

  test('the overlay fallback stays at a still pointer while its modal slides', async ({ page }) => {
    await page.addInitScript(() =>
      Object.defineProperty(HTMLElement.prototype, 'showPopover', { value: undefined }),
    );
    await openStory(page, STORY);
    const from = centerOf(await settledBox(page.getByTestId('card-invoice')));
    const to = centerOf(await settledBox(page.getByTestId('board')));
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 12 });
    await expect(page.getByTestId('windease-drag-overlay')).toBeVisible();
    const drift = await page.evaluate(async ({ x }) => {
      const modal = document.body.appendChild(document.createElement('dialog'));
      modal.id = 'sliding-modal';
      modal.style.transition = 'transform 400ms linear';
      modal.style.transform = 'translateX(0px)';
      modal.showModal();
      modal.getBoundingClientRect();
      modal.style.transform = 'translateX(200px)';
      const frame = () => new Promise(requestAnimationFrame);
      const start = modal.getBoundingClientRect().left;
      let worst = 0;
      while (modal.getBoundingClientRect().left < start + 199) {
        await frame();
        const box = modal.querySelector('[data-testid="windease-drag-overlay"]');
        if (!box) continue;
        const { left, width } = box.getBoundingClientRect();
        worst = Math.max(worst, Math.abs(left + width / 2 - x));
      }
      return worst;
    }, to);
    await expect(page.locator('#sliding-modal').getByTestId('windease-drag-overlay')).toBeVisible();
    expect(drift).toBeLessThan(40);
    await page.mouse.up();
  });

  test('the drag ghost stays inside the viewport at its edges', async ({ page }) => {
    await openStory(page, STORY);
    const from = centerOf(await settledBox(page.getByTestId('card-invoice')));
    const size = page.viewportSize()!;
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    for (const [x, y] of [
      [2, 2],
      [size.width - 2, size.height - 2],
    ] as const) {
      await page.mouse.move(x, y, { steps: 6 });
      const ghost = await settledBox(page.getByTestId('windease-drag-overlay'));
      expect(ghost.x).toBeGreaterThanOrEqual(7.5);
      expect(ghost.y).toBeGreaterThanOrEqual(7.5);
      expect(ghost.x + ghost.w).toBeLessThanOrEqual(size.width - 7.5);
      expect(ghost.y + ghost.h).toBeLessThanOrEqual(size.height - 7.5);
    }
    await page.mouse.up();
  });

  test('flipping a card moves it to the other lane', async ({ page }) => {
    await openStory(page, STORY);
    await expect.poll(() => lanes(page)).toBe('audit:now, payroll:later, taxes:later');
    const before = await settledBox(page.getByTestId('card-audit'));
    await page.getByRole('button', { name: 'Move audit to Later' }).click();
    await expect.poll(() => lanes(page)).toBe('audit:later, payroll:later, taxes:later');
    await expect
      .poll(async () => (await settledBox(page.getByTestId('card-audit'))).x)
      .toBeGreaterThan(before.x + 100);
  });

  test('a held reorder shows only the drag overlay for the moving card', async ({ page }) => {
    await openStory(page, STORY);
    const from = centerOf(await settledBox(page.getByTestId('card-taxes')));
    const payroll = await settledBox(page.getByTestId('card-payroll'));
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(payroll.x + payroll.w / 2, payroll.y + 5, { steps: 12 });

    await expect(page.getByTestId('windease-drag-overlay')).toHaveText('taxes');
    const source = page.getByTestId('board').locator('[data-node="taxes"]');
    await expect(source).toHaveAttribute('aria-hidden', 'true');
    await expect(source).toHaveCSS('opacity', '0');
    await expect(page.getByRole('button', { name: 'Move taxes to Now' })).toHaveCount(0);
    await page.mouse.up();
    await expect.poll(() => lanes(page)).toBe('audit:now, taxes:later, payroll:later');
    await expect(page.getByRole('button', { name: 'Move taxes to Now' })).toBeVisible();
  });

  test('dropping a card alone in its lane preserves the stored order', async ({ page }) => {
    await openStory(page, STORY);
    const card = await settledBox(page.getByTestId('card-audit'));
    const from = centerOf(card);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x, card.y + card.h + 15, { steps: 8 });
    await expect(page.getByTestId('windease-drag-overlay')).toHaveText('audit');
    await page.mouse.move(from.x, from.y, { steps: 8 });
    await page.mouse.up();
    await expect.poll(() => lanes(page)).toBe('audit:now, payroll:later, taxes:later');
  });

  test('dropping into the same lane slot preserves shared order', async ({ page }) => {
    await openStory(page, STORY);
    await page.getByTestId('flip-taxes').click();
    const order = 'audit:now, payroll:later, taxes:now';
    for (const [source, target, fraction] of [
      ['audit', 'taxes', 0.2],
      ['taxes', 'audit', 0.8],
    ] as const) {
      const from = centerOf(await settledBox(page.getByTestId(`card-${source}`)));
      const box = await settledBox(page.getByTestId(`card-${target}`));
      await dragMouse(page, from, { x: box.x + box.w / 2, y: box.y + box.h * fraction });
      await expect.poll(() => lanes(page)).toBe(order);
    }
    const audit = centerOf(await settledBox(page.getByTestId('card-audit')));
    const taxes = await settledBox(page.getByTestId('card-taxes'));
    await dragMouse(page, audit, { x: taxes.x + taxes.w / 2, y: taxes.y + taxes.h * 0.8 });
    await expect.poll(() => lanes(page)).toBe('payroll:later, taxes:now, audit:now');
  });

  test('a card dragged onto the board lands in now, and the sixth is refused', async ({ page }) => {
    await openStory(page, STORY);
    await dragToBoard(page, 'invoice');
    await expect.poll(() => lanes(page)).toContain('invoice:now');
    await dragToBoard(page, 'refund');
    await expect.poll(() => lanes(page)).toContain('refund:now');
    await dragToBoard(page, 'receipt');
    await expect(page.getByTestId('inbox').getByTestId('card-receipt')).toBeVisible();
    expect(await lanes(page)).not.toContain('receipt');
  });

  test('a card returning from the inbox previews and lands in Now', async ({ page }) => {
    await openStory(page, STORY);
    const from = centerOf(await settledBox(page.getByTestId('card-payroll')));
    const inbox = centerOf(await settledBox(page.getByTestId('inbox')));
    await dragMouse(page, from, inbox);
    await expect(page.getByTestId('inbox').getByTestId('card-payroll')).toBeVisible();
    const payroll = centerOf(await settledBox(page.getByTestId('card-payroll')));
    const audit = page.getByTestId('card-audit');
    const initial = await settledBox(audit);
    await page.mouse.move(payroll.x, payroll.y);
    await page.mouse.down();
    await page.mouse.move(initial.x + initial.w / 2, initial.y + initial.h * 0.2, { steps: 12 });
    await expect.poll(async () => (await settledBox(audit)).y).toBeGreaterThan(initial.y + 20);
    await page.mouse.up();
    await expect.poll(() => lanes(page)).toContain('payroll:now');
  });

  test('the lower half of a Now card inserts after it even with Later cards above it', async ({
    page,
  }) => {
    await openStory(page, STORY);
    await page.getByTestId('flip-audit').click();
    await dragToBoard(page, 'invoice');
    await dragToBoard(page, 'refund');
    const invoice = await settledBox(page.getByTestId('card-invoice'));
    const refund = await settledBox(page.getByTestId('card-refund'));
    await dragMouse(page, centerOf(refund), {
      x: invoice.x + invoice.w / 2,
      y: invoice.y + invoice.h * 0.8,
    });
    await expect.poll(() => lanes(page)).toContain('invoice:now, refund:now');
  });

  test('a Later card can move below another Later card despite a longer Now lane', async ({
    page,
  }) => {
    await openStory(page, STORY);
    await dragToBoard(page, 'invoice');
    await dragToBoard(page, 'refund');
    await page.getByTestId('flip-payroll').click();
    await page.getByTestId('flip-taxes').click();
    await page.getByTestId('flip-invoice').click();
    await page.getByTestId('flip-refund').click();
    const invoice = await settledBox(page.getByTestId('card-invoice'));
    const refund = await settledBox(page.getByTestId('card-refund'));
    await dragMouse(page, centerOf(invoice), {
      x: refund.x + refund.w / 2,
      y: refund.y + refund.h * 0.8,
    });
    await expect.poll(() => lanes(page)).toMatch(/refund:later.*invoice:later/);
  });

  test('save and restore round-trip the custom key', async ({ page }) => {
    await openStory(page, STORY);
    await page.getByTestId('save').click();
    await expect(page.getByTestId('saved')).toHaveText('audit:now, payroll:later, taxes:later');
    await page.getByTestId('flip-payroll').click();
    await expect.poll(() => lanes(page)).toBe('audit:now, payroll:now, taxes:later');
    await page.getByTestId('restore').click();
    await expect.poll(() => lanes(page)).toBe('audit:now, payroll:later, taxes:later');
  });
});
