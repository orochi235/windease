import { expect, it } from 'vitest';
import { cssLength, replaceDimensions } from '../css-length.js';

it.each([
  ['calc(40px * sin(atan2(50%, 100px)))', 40 * Math.SQRT1_2],
  ['calc(40px * cos(60deg))', 20],
  ['calc(40px * tan(50grad))', 40],
  ['calc(40px * sin(0.25turn))', 40],
  ['calc(40px * sin(pi / 6))', 20],
  ['calc(40px * cos(acos(0.5)))', 20],
  ['calc(40px * sin(asin(0.5)))', 20],
  ['calc(40px * tan(atan(0.5)))', 20],
  ['calc(1px * pow(2, 3) + 1px * sqrt(16))', 12],
  ['calc(1px * log(8, 2) + 1px * log(e) + 1px * exp(0))', 5],
  ['min(infinity * 1px, 30%)', 60],
  ['max(-infinity * 1px, 30%)', 60],
])('reads %s', (value, expected) => {
  expect(cssLength(value, 200)).toBeCloseTo(expected);
});

it.each(['10deg', 'pi', 'e', 'calc(NaN * 1px)', 'calc(40px * sine(1))', 'calc(2px * exp)', 'auto'])(
  'leaves %s unread',
  (value) => {
    expect(cssLength(value, 200)).toBeNaN();
  },
);

it('reads signed groups, nested functions and exponent lengths', () => {
  expect(cssLength('calc(-(10% + 1e1px) + max(20px, 30px))', 110)).toBeCloseTo(9);
});

it.each([
  '--café2em',
  'é2em',
  String.raw`--a\.2em`,
  String.raw`--a\0000e92em`,
  String.raw`--a\e9 2em`,
  '2emé',
  String.raw`2em\66`,
  '--2em',
  'url(2em)',
  '"2em"',
  '/*2em*/',
])('preserves the CSS token %s when rewriting dimensions', (token) => {
  const value = `${token}, 1em`;
  expect(replaceDimensions(value, () => '16px')).toBe(`${token}, 16px`);
});
