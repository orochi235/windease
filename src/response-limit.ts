/** Listener responses that may follow from one change before it counts as a loop, in a store's
 *  events and in the subscribers of a machine no store owns. */
export const RESPONSE_LIMIT = 1000;

/** Bound branching feedback across synchronous store and machine deliveries. */
export const RESPONSE_VOLUME_LIMIT = 100_000;

let responses: number | undefined;
let answered: boolean | undefined;

export function withResponseBudget<T>(run: () => T): T {
  if (responses !== undefined) return run();
  responses = 0;
  try {
    return run();
  } finally {
    responses = undefined;
  }
}

export function beginResponseDelivery(): boolean | undefined {
  const previous = answered;
  answered = false;
  return previous;
}

export function endResponseDelivery(previous: boolean | undefined): void {
  answered = previous;
}

/** Count a delivery once, regardless of how many changes it caused. */
export function noteResponse(): void {
  if (answered === false && responses !== undefined) {
    answered = true;
    responses++;
  }
}

export function responseVolumeExceeded(): boolean {
  return responses !== undefined && responses > RESPONSE_VOLUME_LIMIT;
}
