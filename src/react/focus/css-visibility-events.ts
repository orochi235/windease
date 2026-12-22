/** CSS effects can change visibility or geometry without a DOM mutation. */
export const CSS_VISIBILITY_EVENTS = [
  'transitionend',
  'transitioncancel',
  'animationend',
  'animationcancel',
] as const;
