/** Listener responses that may follow from one change before it counts as a loop, in a store's
 *  events and in the subscribers of a machine no store owns. */
export const RESPONSE_LIMIT = 1000;

/** Maximum synchronous notification nesting before a listener loop is reported. */
export const NOTIFICATION_LIMIT = 32;

/** The maximum breadth of feedback delivered within one synchronous operation. */
export const RESPONSE_DELIVERY_LIMIT = 100_000;

let activeDeliveries = 0;
let responsesDelivered = 0;

export function enterResponseDelivery(): void {
  if (activeDeliveries++ === 0) responsesDelivered = 0;
}

export function leaveResponseDelivery(): void {
  activeDeliveries--;
}

export function responseDeliveryExceeded(responses: number): boolean {
  return responses > RESPONSE_LIMIT ||
    (responses > 0 && ++responsesDelivered > RESPONSE_DELIVERY_LIMIT);
}
