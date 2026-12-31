// DnD. DragController and insertionIndex live in core; re-exported here so
// `windease/react` consumers keep the import path they had before 0.10.

export {
  type ChildSort,
  type ChildSortEntry,
  defaultChildSort,
  preserveStoreOrder,
} from '../child-sort.js';
export type { DropTargetOptions } from '../dnd/DragController.js';
export {
  type DragCancelReason,
  DragController,
  type DragState,
} from '../dnd/DragController.js';
export type { AcceptContext } from '../dnd/DragEngine/index.js';
export type { EdgeScrollOptions } from '../dnd/edgeScroll.js';
export { childRectsForContainer, insertionIndexByMidpoint } from '../dnd/insertionIndex.js';
export type {
  AffordanceRenderArgs,
  AffordanceRenderer,
} from './affordances.js';
export {
  Container,
  type ContainerProps,
  type DropIntentContext,
  type OverlayContext,
  type OverlayRenderer,
} from './Container.js';
export { DragContext } from './dnd/DragContext.js';
export { DragHandle, type DragHandleProps } from './dnd/DragHandle.js';
export { DragProvider, useDragController } from './dnd/DragProvider.js';
export {
  type DragOverlayContext,
  type DragOverlayRenderer,
  defaultDragOverlay,
} from './dnd/defaultDragOverlay.js';
export {
  type DragHandleHandlers,
  type DragHandleOptions,
  useDragHandle,
} from './dnd/useDragHandle.js';
export { useDragState } from './dnd/useDragState.js';
export { type UseDropTargetOptions, useDropTarget } from './dnd/useDropTarget.js';
export { type StackModel, type StackTab, useStack } from './dnd/useStack.js';
// Keyboard focus and navigation
export { FocusProvider, useFocusBinding } from './focus/FocusProvider.js';
export {
  GeometryProvider,
  useGeometryRegistry,
  useGeometrySource,
} from './focus/useGeometrySource.js';
export {
  useActivity,
  useChildren,
  useFocusedNode,
  useNode,
  useNodeSelector,
  useRootNodes,
} from './hooks.js';
export {
  LayoutContext,
  type LayoutInfo,
  LayoutScope,
  type Rect,
  useChannelsForSelf,
  useIsUnplaced,
  useLayoutContext,
  useLayoutForSelf,
} from './LayoutContext.js';
export {
  type Chrome,
  type ChromeArgs,
  type ChromeHandler,
  type ChromeMap,
  NodeRenderer,
  type NodeRendererProps,
  Root,
  type RootProps,
} from './NodeRenderer.js';
// Declarative tree binding
export { ParentContext, ParentScope, useParentId } from './ParentContext.js';
export { Context, Provider, useStore } from './Provider.js';
export { PaneStrip, type PaneStripProps, type StripPane } from './pane-strip/PaneStrip.js';
export type { PanelProps, ZoneProps } from './presets/index.js';
// Preset components
export { Panel, Zone } from './presets/index.js';
// Strategy + layout
export {
  type StrategyRegistry,
  StrategyRegistryProvider,
  type StrategyRegistryProviderProps,
  useStrategyRegistry,
} from './strategies.js';
export { type ContainerLayout, useContainerLayout } from './useContainerLayout.js';
export { useGesture } from './useGesture.js';
export {
  Workspace,
  type WorkspaceProps,
  WorkspaceRoot,
  type WorkspaceRootProps,
} from './Workspace.js';
