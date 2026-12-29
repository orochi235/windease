import { expect, it } from 'vitest';
import type { FloatHook } from './layout-types.js';
import { screenPoint } from './space.js';
import type { FloatInput } from './tear/types.js';

it('requires layout coordinates at both float entry points', () => {
  const screen = screenPoint({ clientX: 300, clientY: 100 });
  // @ts-expect-error the strategy hook cannot take screen coordinates
  const hookPoint: Parameters<FloatHook['place']>[0]['at'] = screen;
  // @ts-expect-error floatNode cannot take screen coordinates
  const floatPoint: FloatInput['at'] = screen;
  const local = { x: 50, y: 20 } satisfies FloatInput['at'];
  expect([hookPoint, floatPoint, local]).toHaveLength(3);
});
