import { describe, expect, it } from 'vitest';
import { fontUnitPixels } from './scoped-styles.js';

const PROPERTIES = new Map(['em', 'ch', 'lh'].map((unit) => [unit, `--windease-font-${unit}`]));

function computed(fontSize: string, lineHeight: string, lengths: Record<string, string>) {
  return {
    fontSize,
    lineHeight,
    getPropertyValue: (name: string) => lengths[name] ?? '',
  } as CSSStyleDeclaration;
}

describe('fontUnitPixels', () => {
  it('reads each unit at rest as the browser resolved it', () => {
    const css = computed('24px', 'normal', {
      '--windease-font-em': '24px',
      '--windease-font-ch': '12.5px',
      '--windease-font-lh': '28px',
    });
    expect(fontUnitPixels(css, 'em', PROPERTIES)).toBe(24);
    expect(fontUnitPixels(css, 'ch', PROPERTIES)).toBe(12.5);
    expect(fontUnitPixels(css, 'lh', PROPERTIES)).toBe(28);
  });

  // WebKit resolves registered lengths against the font a transition is heading for.
  it('follows the font on its way while registered lengths hold its target', () => {
    const lengths = {
      '--windease-font-em': '36px',
      '--windease-font-ch': '18px',
      '--windease-font-lh': '54px',
    };
    const css = computed('24px', 'normal', lengths);
    expect(fontUnitPixels(css, 'em', PROPERTIES)).toBe(24);
    expect(fontUnitPixels(css, 'ch', PROPERTIES)).toBe(12);
    expect(fontUnitPixels(css, 'lh', PROPERTIES)).toBe(36);
    // A line height the font does not set stays put.
    expect(fontUnitPixels(computed('24px', '20px', lengths), 'lh', PROPERTIES)).toBe(20);
  });

  it('answers without registered lengths, and at a zero font size', () => {
    const css = computed('16px', 'normal', {});
    expect(fontUnitPixels(css, 'em', undefined)).toBe(16);
    expect(fontUnitPixels(css, 'ch', undefined)).toBeUndefined();
    const zero = computed('0px', 'normal', {
      '--windease-font-em': '0px',
      '--windease-font-ch': '0px',
    });
    expect(fontUnitPixels(zero, 'em', PROPERTIES)).toBe(0);
    expect(fontUnitPixels(zero, 'ch', PROPERTIES)).toBe(0);
  });
});
