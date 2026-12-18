import { machineIdentity } from '../fsm.js';
import type { Node } from '../node.js';

const registrationKeys = new WeakMap<object, number>();
let nextRegistrationKey = 0;

export function registrationKey(node: Node): number {
  const identity = machineIdentity(node.lifecycle);
  const key = registrationKeys.get(identity);
  if (key !== undefined) return key;
  const registered = nextRegistrationKey++;
  registrationKeys.set(identity, registered);
  return registered;
}
