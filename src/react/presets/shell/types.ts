import type { CSSProperties, ReactNode, RefObject } from 'react';
import type { ChildSort } from '../../../child-sort.js';
import type { AcceptPolicy } from '../../../dnd/DragEngine/index.js';
import type { EdgeScrollOptions } from '../../../dnd/edgeScroll.js';
import type { DropIntent, NodeId, View } from '../../../index.js';
import type { ElementInput } from '../../../view-dom.js';
import type { DragHandleHandlers } from '../../dnd/useDragHandle.js';
import type { DropIntentContext, DropIntentTargetOptions } from '../../dnd/useDropIntentTarget.js';
import type { GeometryOwner } from '../../focus/useGeometrySource.js';
import type { LayoutInfo } from '../../LayoutContext.js';
import type { ChildRegistryAPI } from '../../ParentContext.js';
import type { ContainerLayout } from '../../useContainerLayout.js';

export interface PresetShellProps {
  kind: string;
  id: NodeId;
  registry: ChildRegistryAPI;
  initialParentId?: NodeId | undefined;
  children?: ReactNode | undefined;
  className?: string | undefined;
  style?: CSSProperties | undefined;
  title?: ReactNode | undefined;
  testId?: string | undefined;
  sort?: ChildSort | undefined;
  /** Optional ref attached to the wrapper div — used by ZoneWithLayout to
   *  measure the container viewport. */
  innerRef?: RefObject<HTMLDivElement | null> | undefined;
  /** Drag bindings for a Panel that uses its own shell as the grip. */
  grip?: DragHandleHandlers | undefined;
  /** When true, registers the wrapper div as a drop target via
   *  `useDropIntentTarget`. The hook is always called (to preserve hook
   *  order); registration is conditional on this flag. */
  acceptsDrops?: boolean | undefined;
  /** Drop hit-test inputs, from the preset that owns them. `<Container>` runs
   *  the same hook. */
  drop?:
    | {
        stackOnDrop?: boolean | undefined;
        splitOnDrop?: boolean | undefined;
        splitPreview?: DropIntentTargetOptions['splitPreview'];
        dropIntent?: ((ctx: DropIntentContext) => DropIntent | undefined) | undefined;
        acceptPolicy?: AcceptPolicy | undefined;
        scrollRef?: ElementInput | undefined;
        edgeScroll?: EdgeScrollOptions | undefined;
        /** A strategy places these children. Without one, CSS does, and the
         *  arrangement is measured from the DOM. */
        hostsLayout?: boolean | undefined;
        /** The free cell under a layout-pixel point, read under `drop.cell`. */
        cellAt?: ContainerLayout['cellAt'] | undefined;
        sticky?: ContainerLayout['sticky'] | undefined;
        readBaseLayout?: DropIntentTargetOptions['readBaseLayout'];
      }
    | undefined;
  /** Wraps this preset's content in a measurement box reporting its natural
   *  extent, for a node whose `hints.sizing` asked to be measured. */
  measure?:
    | {
        observe: ContainerLayout['observeNatural'] | undefined;
        widthByContent: boolean;
        heightByContent: boolean;
      }
    | undefined;
  /** The pane an armed seam would bury, for a shell that owns an
   *  affordance layer. Published to descendants, never read for this shell —
   *  a seam names one of its own container's children. */
  buryArmedId?: NodeId | null | undefined;
  /** Whether these placements came from a live drop preview, and whether that
   *  preview split a child's slot. The second is read back off the DOM by the
   *  hit-test, which resolves against the un-displaced row while it is set. */
  preview?: { active: boolean; split: boolean } | undefined;
  /**
   * This shell's own layout, published to its descendants. Applied *inside*
   * the wrapper so the shell keeps reading the parent's scope: a container
   * preset that provided its own around itself would look up its rect in its
   * children's map, find nothing, and render unplaced.
   */
  provide?: LayoutInfo | undefined;
  /** The transform applied to content the browser arranges. */
  flowView?: View | undefined;
  geometryOwner?: GeometryOwner | null;
  /** A clipping frame around the wrapper, for a fitted zone: measured for the
   *  fit, and placed where the wrapper would have been. */
  frame?: { ref: RefObject<HTMLDivElement | null>; style: CSSProperties } | undefined;
}
