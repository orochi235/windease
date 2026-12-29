import { fireEvent, render, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { SplitAndUnsplit } from './SplitOperation.stories.js';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('uses each mounted split board’s own layout even when node ids match', () => {
  function bounds(element: Element) {
    const width = element.closest('[data-narrow]') ? 80 : 718;
    return new DOMRect(0, 0, width, 438);
  }
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    return bounds(this);
  });
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(private readonly callback: ResizeObserverCallback) {}
      observe(target: Element) {
        this.callback(
          [{ target, contentRect: bounds(target) } as ResizeObserverEntry],
          this as unknown as ResizeObserver,
        );
      }
      disconnect() {}
    },
  );

  const { getByTestId } = render(
    <>
      <div data-testid="narrow" data-narrow>
        <SplitAndUnsplit />
      </div>
      <div data-testid="wide">
        <SplitAndUnsplit />
      </div>
    </>,
  );

  const narrow = within(getByTestId('narrow'));
  fireEvent.click(narrow.getByTestId('strict'));
  fireEvent.click(narrow.getByTestId('split-y'));
  expect(narrow.getByTestId('split-refused').textContent).toContain('No space');

  const wide = within(getByTestId('wide'));
  fireEvent.click(wide.getByTestId('strict'));
  fireEvent.click(wide.getByTestId('split-y'));
  expect(wide.getByTestId('split-refused').textContent).toBe('');
});
