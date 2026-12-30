/** Listener responses that may follow from one change before it counts as a loop, in a store's
 *  events and in the subscribers of a machine no store owns. */
export const RESPONSE_LIMIT = 1000;

/** Maximum synchronous notification nesting before a listener loop is reported. */
export const NOTIFICATION_LIMIT = 32;

/** The maximum breadth of feedback delivered within one synchronous operation. */
export const RESPONSE_DELIVERY_LIMIT = 100_000;

let activeDeliveries = 0;
let respondingDeliveries = 0;

export interface ResponseSource {
  responded?: true;
}

let source: ResponseSource | undefined;

export function setResponseSource(next: ResponseSource | undefined): ResponseSource | undefined {
  const previous = source;
  source = next;
  return previous;
}

export function noteDeliveryResponse(): void {
  if (source && !source.responded) {
    source.responded = true;
    respondingDeliveries++;
  }
}

export function enterResponseDelivery(): void {
  if (activeDeliveries++ === 0) respondingDeliveries = 0;
}

export function leaveResponseDelivery(): void {
  activeDeliveries--;
}

export function responseDeliveryExceeded(responses: number): boolean {
  return responses > RESPONSE_LIMIT || respondingDeliveries > RESPONSE_DELIVERY_LIMIT;
}
