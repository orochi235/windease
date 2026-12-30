/** Listener responses that may follow from one change before it counts as a loop, in a store's
 *  events and in the subscribers of a machine no store owns. */
export const RESPONSE_LIMIT = 1000;

/** Maximum synchronous notification nesting before a listener loop is reported. */
export const NOTIFICATION_LIMIT = 32;
