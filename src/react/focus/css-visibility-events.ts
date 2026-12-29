/** Where a finished CSS effect leaves a pane, which no DOM mutation reports. */
export const CSS_EFFECT_ENDS = [
  'transitionend',
  'transitioncancel',
  'animationend',
  'animationcancel',
] as const;

/** CSS effects can show or hide a pane without a DOM mutation, from their first frame on. */
export const CSS_VISIBILITY_EVENTS = [
  'transitionrun',
  'transitionstart',
  'animationstart',
  'animationiteration',
  ...CSS_EFFECT_ENDS,
] as const;
