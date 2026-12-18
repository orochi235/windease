import { expectTypeOf, it } from 'vitest';
import type { DropConfig } from './container-config.js';

it('requires a cell mode for strict fit', () => {
  const strict: DropConfig = { cell: 'displace', fit: 'refuse' };
  expectTypeOf(strict).toExtend<DropConfig>();
  // @ts-expect-error Strict fit has no effect without cell mode.
  const missing: DropConfig = { fit: 'refuse' };
  void missing;
  // @ts-expect-error An explicitly disabled cell mode also cannot request strict fit.
  const disabled: DropConfig = { cell: false, fit: 'refuse' };
  void disabled;
});
