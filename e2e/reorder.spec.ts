import { fileURLToPath } from 'node:url';
import { expect, type Page, test } from '@playwright/test';
import { centerOf, openStory, settledBox } from './fixtures.js';

/** Rendered child order inside a container, per the DOM's placements. */
function orderIn(page: Page, containerId: string) {
  return page.evaluate((id) => {
    const box = document.querySelector(`[data-node-container="${id}"]`);
    const kids = [...(box?.querySelectorAll('[data-node]') ?? [])].filter(
      (el) =>
        el.parentElement === box || el.parentElement?.getAttribute('data-node-container') === id,
    );
    return kids
      .map((el) => ({
        id: el.getAttribute('data-node'),
        x: el.getBoundingClientRect().x,
        y: el.getBoundingClientRect().y,
      }))
      .sort((a, b) => a.x - b.x || a.y - b.y)
      .map((k) => k.id);
  }, containerId);
}

async function drag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 15 });
  await page.mouse.up();
}

test('a nested hold grip keeps its own touch action', async ({ page }) => {
  await page.setContent(`
    <div data-windease-reorder="handle">
      <button id="outer" data-windease-handle data-windease-grip-policy="claim">Outer grip</button>
      <div data-windease-reorder="handle" data-windease-touch-scroll="hold">
        <button id="hold" data-windease-handle data-windease-grip-policy="hold">Hold grip</button>
        <div data-windease-reorder="handle">
          <button id="immediate" data-windease-handle data-windease-grip-policy="claim">Immediate grip</button>
        </div>
      </div>
    </div>`);
  await page.addStyleTag({
    path: fileURLToPath(new URL('../src/react/styles.css', import.meta.url)),
  });
  await expect(page.locator('#outer')).toHaveCSS('touch-action', 'none');
  await expect(page.locator('#hold')).toHaveCSS('touch-action', 'auto');
  await expect(page.locator('#hold')).toHaveCSS('user-select', 'none');
  await expect(page.locator('#immediate')).not.toHaveCSS('user-select', 'none');
  await expect(page.locator('#immediate')).toHaveCSS('touch-action', 'none');
});

test.describe('reorder: true — Firefox-like tabs', () => {
  const STORY = 'reorder--firefox-tabs';

  test('dragging a tab along its strip reorders it, and the release selects nothing', async ({
    page,
  }) => {
    await openStory(page, STORY);
    await expect.poll(() => orderIn(page, 'top-strip')).toEqual(['news', 'mail', 'docs', 'maps']);
    const mail = centerOf(await settledBox(page.getByTestId('tab-mail')));
    const maps = await settledBox(page.getByTestId('tab-maps'));
    await drag(page, mail, { x: maps.x + maps.w * 0.75, y: mail.y });
    await expect.poll(() => orderIn(page, 'top-strip')).toEqual(['news', 'docs', 'maps', 'mail']);
    await expect(page.getByTestId('selected')).toHaveText('news');
  });

  test('a click on a tab selects it without moving it', async ({ page }) => {
    await openStory(page, STORY);
    await expect(page.getByTestId('selected')).toHaveText('news');
    await page.getByTestId('tab-mail').click();
    await expect(page.getByTestId('selected')).toHaveText('mail');
    expect(await orderIn(page, 'top-strip')).toEqual(['news', 'mail', 'docs', 'maps']);
  });

  test('dragging a tab into the other window moves it there', async ({ page }) => {
    await openStory(page, STORY);
    const music = centerOf(await settledBox(page.getByTestId('tab-music')));
    const maps = await settledBox(page.getByTestId('tab-maps'));
    await drag(page, music, { x: maps.x + maps.w * 0.75, y: maps.y + maps.h / 2 });
    await expect
      .poll(() => orderIn(page, 'top-strip'))
      .toEqual(['news', 'mail', 'docs', 'maps', 'music']);
    expect(await orderIn(page, 'bottom-strip')).toEqual(['notes']);
  });

  test('a tab claims touches until touchScroll hands them back to the page', async ({ page }) => {
    await openStory(page, STORY);
    const touchAction = () =>
      page.locator('[data-node="mail"]').evaluate((el) => getComputedStyle(el).touchAction);
    await expect.poll(touchAction).toBe('none');
    await page.getByTestId('touch-scroll').check();
    await expect.poll(touchAction).toBe('auto');
    await page.getByTestId('touch-scroll').uncheck();
    await expect.poll(touchAction).toBe('none');
  });
});

test.describe("reorder: 'handle' — presets", () => {
  const STORY = 'reorder--handle';

  test('only the marked grip starts a drag; the label still clicks', async ({ page }) => {
    await openStory(page, STORY);
    const initial = ['inbox', 'drafts', 'sent', 'archive'];
    await expect.poll(() => orderIn(page, 'folders')).toEqual(initial);

    const label = centerOf(await settledBox(page.getByTestId('row-inbox')));
    const sent = await settledBox(page.getByTestId('row-sent'));
    await drag(page, label, { x: label.x, y: sent.y + sent.h * 0.9 });
    expect(await orderIn(page, 'folders')).toEqual(initial);

    await page.getByTestId('row-drafts').press('Enter');
    await expect(page.getByTestId('selected')).toHaveText('drafts');
    await expect(page.getByTestId('row-drafts')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('row-inbox')).toHaveAttribute('aria-pressed', 'false');
    expect(await orderIn(page, 'folders')).toEqual(initial);

    const grip = centerOf(await settledBox(page.getByTestId('grip-inbox')));
    const archive = await settledBox(page.locator('[data-node="archive"]'));
    await drag(page, grip, { x: grip.x, y: archive.y + archive.h * 0.8 });
    await expect
      .poll(() => orderIn(page, 'folders'))
      .toEqual(['drafts', 'sent', 'archive', 'inbox']);
  });

  test('the grip claims touches and the rest of the row leaves them to the page', async ({
    page,
  }) => {
    await openStory(page, STORY);
    const touchAction = (testId: string) =>
      page.getByTestId(testId).evaluate((el) => getComputedStyle(el).touchAction);
    await expect.poll(() => touchAction('grip-inbox')).toBe('none');
    expect(await touchAction('row-inbox')).toBe('auto');
  });

  test('an authored important inline grip still gets a touch box', async ({ page }) => {
    await openStory(page, STORY);
    await page.addStyleTag({
      content: 'body [data-testid="grip-inbox"] { display: inline !important; }',
    });
    const grip = page.getByTestId('grip-inbox');
    await expect(grip).toHaveCSS('display', 'inline-block');
    await expect(grip).toHaveCSS('touch-action', 'none');
  });

  for (const release of ['over the grip', 'elsewhere', 'on cancel'] as const) {
    test(`restores the grip display after its active style ends ${release}`, async ({ page }) => {
      await openStory(page, STORY);
      const styles = await page.addStyleTag({
        content: `
          body .ro-row [data-windease-handle][data-testid="grip-inbox"] { display: block; }
          body .ro-row [data-windease-handle][data-testid="grip-inbox"]:active { display: inline; }
        `,
      });
      const grip = page.getByTestId('grip-inbox');
      const at = centerOf(await settledBox(grip));
      await page.mouse.move(at.x, at.y);
      await page.mouse.down();
      await grip.dispatchEvent('pointerover', { bubbles: true });
      await expect(grip).toHaveCSS('display', 'inline-block');
      if (release === 'on cancel') {
        // CSSOM edits miss the mutation observer, like a browser interaction state change.
        await styles.evaluate((style) =>
          ((style as HTMLStyleElement).sheet!.cssRules[1] as CSSStyleRule).style.setProperty(
            'display',
            'block',
          ),
        );
        await grip.dispatchEvent('pointercancel', { bubbles: true });
        await expect(grip).toHaveCSS('display', 'block');
      }
      if (release === 'elsewhere') await page.mouse.move(at.x + 150, at.y);
      await page.mouse.up();
      await expect(grip).toHaveCSS('display', 'block');
    });
  }

  for (const scene of ['clipped', 'closed host', 'closed modal', 'new modal'] as const) {
    test(`checks modal blocking from the visible part of a ${scene} grip`, async ({ page }) => {
      await openStory(page, STORY);
      const grip = page.getByTestId('grip-inbox');
      await expect(grip).toHaveAttribute('data-windease-grip-policy', 'claim');
      await grip.evaluate((grip, scene) => {
        const { x, y } = grip.getBoundingClientRect();
        for (let ancestor = grip.parentElement; ancestor; ancestor = ancestor.parentElement) {
          Object.assign(ancestor.style, {
            transform: 'none',
            contain: 'none',
            overflow: 'visible',
            willChange: 'auto',
          });
          if (ancestor.hasAttribute('data-windease-reorder')) ancestor.style.zIndex = '10000';
        }
        const host = document.createElement('div');
        host.style.cssText = 'position:fixed;inset:0;z-index:10000';
        grip.before(host);
        host.append(grip);
        if (scene !== 'clipped') {
          const root = host.attachShadow({ mode: 'closed' });
          root.innerHTML =
            scene === 'closed modal' ? '<dialog><slot></slot></dialog>' : '<slot></slot>';
          root.querySelector('dialog')?.showModal();
        }
        grip.style.cssText = `position:fixed;left:${x}px;top:${y}px;width:80px;height:40px;display:block`;
        const icon = document.createElement('span');
        icon.dataset.testid = 'live-icon';
        icon.style.cssText = 'display:block;width:15px;height:15px;pointer-events:auto';
        icon.textContent = '⋮';
        grip.replaceChildren(icon);
        if (scene === 'clipped') grip.style.clipPath = 'inset(0 65px 25px 0)';
        else grip.style.pointerEvents = 'none';
      }, scene);
      const at = centerOf(await settledBox(page.getByTestId('live-icon')));
      expect(
        await page.evaluate(
          ({ x, y }) => document.elementFromPoint(x, y)?.getAttribute('data-testid'),
          at,
        ),
      ).toBe('live-icon');
      await page.mouse.move(at.x, at.y);
      await page.mouse.down();
      if (scene === 'new modal') {
        await page.evaluate(() =>
          document.body.appendChild(document.createElement('dialog')).showModal(),
        );
      }
      await page.mouse.move(at.x + 30, at.y);
      await expect(page.getByTestId('windease-drag-overlay')).toHaveCount(
        scene === 'new modal' ? 0 : 1,
      );
      await page.mouse.up();
    });
  }

  test('aligns the fallback ghost with the pointer under CSS zoom', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(HTMLElement.prototype, 'showPopover', {
        configurable: true,
        value: undefined,
      });
      document.addEventListener(
        'DOMContentLoaded',
        () => {
          document.body.style.zoom = '0.8';
        },
        { once: true },
      );
    });
    await openStory(page, STORY);
    const from = centerOf(await settledBox(page.getByTestId('grip-inbox')));
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    const pointer = { x: Math.round(from.x + 125), y: Math.round(from.y + 50) };
    await page.mouse.move(pointer.x, pointer.y);
    const overlay = page.getByTestId('windease-drag-overlay');
    await overlay.evaluate((el) => {
      el.style.transform = 'none';
    });
    const at = await settledBox(overlay);
    expect(Math.abs(at.x - pointer.x)).toBeLessThan(1);
    expect(Math.abs(at.y - pointer.y)).toBeLessThan(1);
    await page.mouse.up();
  });

  test('a text-only contents grip has a box that claims touch drags', async ({ page }) => {
    await openStory(page, STORY);
    const grip = page.getByTestId('grip-inbox');
    await grip.evaluate((element) => {
      element.style.display = 'contents';
    });
    await expect(grip).toHaveAttribute('data-windease-inline-grip', '');
    await expect(grip).not.toHaveCSS('display', 'contents');
    await expect(grip).toHaveCSS('touch-action', 'none');
    expect((await settledBox(grip)).w).toBeGreaterThan(0);
  });
});

for (const duringHold of ['ordinary', 'modal', 'unslot'] as const) {
  test(`a touch hold in a closed slot handles ${duringHold} rendering`, async ({ page }) => {
    await openStory(page, 'reorder--touch-hold');
    await page.clock.install();
    await page
      .locator('[data-windease-reorder]')
      .first()
      .evaluate((grip, change) => {
        const host = document.createElement('div');
        const root = host.attachShadow({ mode: 'closed' });
        root.innerHTML = '<slot name="grip"></slot><dialog>Modal</dialog>';
        grip.before(host);
        host.append(grip);
        grip.setAttribute('slot', 'grip');

        const pressed = grip.querySelector('[data-testid^="song-"]') ?? grip;
        const box = pressed.getBoundingClientRect();
        pressed.dispatchEvent(
          new PointerEvent('pointerdown', {
            clientX: box.x + box.width / 2,
            clientY: box.y + box.height / 2,
            pointerId: 1,
            pointerType: 'touch',
            buttons: 1,
            bubbles: true,
            composed: true,
          }),
        );
        if (change === 'modal') root.querySelector('dialog')?.showModal();
        if (change === 'unslot') grip.setAttribute('slot', 'other');
      }, duringHold);
    await page.clock.runFor(1_000);
    const overlay = page.getByTestId('windease-drag-overlay');
    if (duringHold === 'ordinary') await expect(overlay).toHaveCount(1);
    else await expect(overlay).toHaveCount(0);
  });
}
