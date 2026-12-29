// The pager strategy wrapper: its pieces live in src/layout/page/.
export {
  areaOf,
  innerLayer,
  innerOptions,
  isPageStrategy,
  type PageAffordanceMeta,
  type PageMode,
  type PageState,
  pageInnerStrategy,
} from './page/config.js';
export { assignedArrivalPage, assignedPage, assignedPageItems } from './page/paginate.js';
export { shownPageInput } from './page/state.js';
export { pageStrategy } from './page/strategy.js';
