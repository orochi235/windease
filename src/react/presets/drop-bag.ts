import type { DropIntentTargetOptions } from '../dnd/useDropIntentTarget.js';
import type { ContainerLayout } from '../useContainerLayout.js';
import { defined } from './defined.js';
import type { CommonBindingProps } from './props.js';
import type { PresetShellProps } from './shell/types.js';

/** Collects a preset's drop-related props into the bag `PresetShell` forwards
 *  to `useDropIntentTarget` — one place a new drop prop or preset variant has
 *  to reach, instead of four call sites that can silently diverge. */
export function dropBag(
  props: CommonBindingProps,
  layout?: Pick<ContainerLayout, 'cellAt' | 'mode' | 'sticky'>,
  readBaseLayout?: DropIntentTargetOptions['readBaseLayout'],
): PresetShellProps['drop'] {
  return defined({
    stackOnDrop: props.stackOnDrop,
    splitOnDrop: props.splitOnDrop,
    splitPreview: props.splitPreview ?? 'layout',
    dropIntent: props.dropIntent,
    acceptPolicy: props.acceptPolicy,
    scrollRef: props.scrollRef,
    edgeScroll: props.edgeScroll,
    hostsLayout: layout?.mode === 'placed' ? true : undefined,
    cellAt: layout?.mode === 'placed' ? layout.cellAt : undefined,
    sticky: layout?.sticky,
    readBaseLayout: layout?.mode === 'placed' ? readBaseLayout : undefined,
  });
}
