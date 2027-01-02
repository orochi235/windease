import {
  type CSSProperties,
  type ReactNode,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { asNodeId, type LayoutStrategy, type NodeId, Store, stripStrategy } from '../../index.js';
import { trace } from '../../trace.js';
import type { ElementInput } from '../../view-dom.js';
import { useLayoutContext, useLayoutForSelf } from '../LayoutContext.js';
import { Provider } from '../Provider.js';
import { Panel, Zone } from '../presets/index.js';
import { StrategyRegistryProvider } from '../strategies.js';
import { drawnSize, type HeldSizes, leftToFill, regrown, type SizedPane } from './held-sizes.js';

const STRATEGIES = { strip: stripStrategy as unknown as LayoutStrategy<unknown> };
const UNCAPPED = 1e6;
const NO_SIZES: Readonly<Record<string, number>> = {};

/** One pane of a {@link PaneStrip}. */
export interface StripPane {
  /** Stable for the pane's life, and the key its size is reported under. */
  id: string;
  /** Its accessible name, which the seams beside it are named after. */
  title: string;
  content: ReactNode;
  /** Its size until someone drags it, in the strip's `unit`. */
  size?: number;
  /** The least it is dragged to, in pixels. Default 0. */
  min?: number;
  /** The most it is dragged to, in pixels. */
  max?: number;
  /** Takes whatever the other panes leave, however often they are dragged. One pane in a strip fills. */
  fill?: boolean;
  /** Takes the pane out of the strip. It comes back at the size it had. */
  hidden?: boolean;
  /** Sizes the pane to its content, as when only its header shows. It opens again at the size it had. */
  folded?: boolean;
  /** Class on the box that holds the content, at the pane's width and height. */
  className?: string;
}

/** Props for {@link PaneStrip}. */
export interface PaneStripProps {
  /** The strip's node id. A pane's is this, a hyphen, and the pane's `id`, which it carries as `data-node`. */
  id?: string;
  /** `'x'` lays the panes side by side, `'y'` stacks them. */
  axis: 'x' | 'y';
  /** The panes in order. */
  panes: readonly StripPane[];
  /**
   * What `sizes` and `StripPane.size` count: `'px'`, the default, holds a pane's pixels as the strip is resized, and
   * `'share'` its fraction of the strip.
   */
  unit?: 'px' | 'share';
  /**
   * The sizes the panes have been dragged to, by pane id. Given, they are controlled: a drag whose report the host does
   * not adopt goes back on release. Omit them to have the strip keep its own for as long as it is mounted.
   */
  sizes?: Readonly<Record<string, number>>;
  /** Called once a drag or key press ends, with every pane's dragged size: the place to save them. */
  onSizesChange?: (sizes: Readonly<Record<string, number>>) => void;
  /** Called as a drag moves, with each size it proposes. For readouts; save from `onSizesChange`. */
  onSizing?: (id: string, size: number) => void;
  className?: string;
  style?: CSSProperties;
  /** Fixed extent. Omit in an app, where the strip measures its own box; supply it where nothing measures, as in jsdom. */
  viewport?: { w: number; h: number };
  /** The element that scrolls the strip, when something around it does. */
  scrollRef?: ElementInput;
}

/** The size a proposed placement states along `side`, in `unit`. The strip writes pixels for a pane that has no share,
 *  or a share of nothing, so those are counted against the strip's `length`. */
function proposedSize(
  next: Readonly<Record<string, unknown>>,
  side: 'w' | 'h',
  unit: 'px' | 'share',
  length: number,
): number | undefined {
  const share = next.share as Partial<Record<'w' | 'h', number>> | number | undefined;
  const size = (next.size as Partial<Record<'w' | 'h', number>> | undefined)?.[side];
  if (size !== undefined) return unit === 'share' && length > 0 ? size / length : size;
  return typeof share === 'number' ? share : share?.[side];
}

interface PaneProps {
  id: NodeId;
  pane: StripPane;
  order: number;
  side: 'w' | 'h';
  unit: 'px' | 'share';
  size: number | undefined;
  onProposal: (next: Readonly<Record<string, unknown>>) => void;
  onExtent: (extent: number | undefined) => void;
}

/**
 * What a pane draws now: its content, except that a pane shown again draws what it last drew until the strip has placed
 * it. Its box has no display before that, and an element mounting into it could not take focus.
 */
function useContentOncePlaced(content: ReactNode, hidden: boolean, placed: boolean): ReactNode {
  const wasHidden = useRef(hidden);
  const last = useRef(content);
  const drawn = !hidden && wasHidden.current && !placed ? last.current : content;
  useLayoutEffect(() => {
    if (hidden || placed) wasHidden.current = hidden;
    last.current = drawn;
  });
  return drawn;
}

function Pane({ id, pane, order, side, unit, size, onProposal, onExtent }: PaneProps) {
  const { title, min = 0, max, fill = false, folded = false, hidden = false } = pane;
  // Held steady between renders, since the panel reconciles each new object into the store.
  const meta = useMemo(() => ({ title }), [title]);
  const placement = useMemo(() => {
    if (folded) return { fill: undefined, size: undefined, share: undefined };
    if (fill) return { fill: true, size: undefined, share: undefined };
    if (size === undefined) return { fill: undefined, size: undefined, share: undefined };
    // A strip reads no share of nothing.
    if (unit === 'share' && size > 0)
      return { fill: undefined, size: undefined, share: { [side]: size } };
    return { fill: undefined, size: { [side]: size }, share: undefined };
  }, [fill, folded, side, size, unit]);
  const hints = useMemo(() => {
    const limit = (extent: number) => ({ w: 0, h: 0, [side]: extent });
    return {
      ...(folded ? { sizing: { [side]: 'content' as const } } : null),
      minSize: limit(folded ? 0 : min),
      maxSize: { w: UNCAPPED, h: UNCAPPED, [side]: (folded ? undefined : max) ?? UNCAPPED },
    };
  }, [folded, max, min, side]);
  const extent = useLayoutForSelf(id)?.[side];
  const unmeasured = useLayoutContext().placements.size === 0;
  const content = useContentOncePlaced(pane.content, hidden, extent !== undefined || unmeasured);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `onExtent` is new each render and only records.
  useLayoutEffect(() => onExtent(extent), [extent]);
  return (
    <Panel
      id={id}
      order={order}
      meta={meta}
      hidden={hidden}
      hints={hints}
      placement={placement}
      // Content alone sizes a folded pane, so no seam may.
      lock={folded ? { resize: true } : false}
      // The content is the app's own region, with its own tab stops and look.
      focusable={false}
      className={pane.className ? `windease-strip-pane ${pane.className}` : 'windease-strip-pane'}
      onPlacementChange={onProposal}
    >
      {content}
    </Panel>
  );
}

/** Tells `onChange` the strip's length, and of anything else that changes the room its panes have. */
function StripRoom({
  side,
  shown,
  onChange,
}: {
  side: 'w' | 'h';
  shown: string;
  onChange: (length: number) => void;
}) {
  const length = useLayoutContext().viewport?.[side];
  // biome-ignore lint/correctness/useExhaustiveDependencies: `shown` is what else changes the room.
  useLayoutEffect(() => {
    if (length !== undefined) onChange(length);
  }, [length, shown]);
  return null;
}

/**
 * Panes in a row or a stack, with a seam between each two that trades size between them. One pane may `fill`, taking
 * what the others leave; the rest keep the size they were dragged to, which `onSizesChange` reports for the host to
 * save and hand back as `sizes`. It brings its own store and strategy, so it needs no `Provider` around it.
 * @group Components
 */
export function PaneStrip({
  id,
  axis,
  panes,
  unit = 'px',
  sizes,
  onSizesChange,
  onSizing,
  className,
  style,
  viewport,
  scrollRef,
}: PaneStripProps) {
  const [store] = useState(() => new Store());
  const ownId = useId();
  const zone = asNodeId(id ?? ownId);
  const side = axis === 'x' ? 'w' : 'h';
  const nodeId = (id: string) => asNodeId(`${zone}-${id}`);
  const [own, setOwn] = useState(NO_SIZES);
  const chosen = sizes ?? own;
  const [held, setHeld] = useState<HeldSizes>(() => new Map());
  const extents = useRef(new Map<string, number>());
  const chosenOf = (pane: StripPane) =>
    Object.hasOwn(chosen, pane.id) ? chosen[pane.id] : pane.size;

  // Every proposal of one seam movement comes before the next render, so each builds on what this holds.
  const now = useRef({ held, length: 0, left: Number.POSITIVE_INFINITY });
  const hold = (next: HeldSizes) => {
    now.current.held = next;
    setHeld(next);
  };
  const sized = (): SizedPane[] =>
    panes.map((pane) => ({
      id: pane.id,
      sizeless: !!pane.fill || !!pane.hidden,
      chosen: chosenOf(pane),
      ...(pane.folded ? { extent: extents.current.get(pane.id) ?? 0 } : null),
    }));

  const propose = (pane: StripPane, size: number | undefined) => {
    if (pane.fill || pane.folded) return;
    hold(new Map(now.current.held).set(pane.id, { size, over: chosenOf(pane) }));
    now.current.left = leftToFill(now.current.length, sized(), now.current.held);
    if (size !== undefined) onSizing?.(pane.id, size);
  };

  const settle = (resized: readonly NodeId[]) => {
    const moved = panes.filter((pane) => !pane.fill && resized.includes(nodeId(pane.id)));
    if (moved.length === 0) return;
    const next = Object.assign(Object.create(null) as Record<string, number>, chosen);
    const rest = new Map(now.current.held);
    for (const pane of moved) {
      const size = drawnSize(rest, pane.id, chosenOf(pane));
      if (size !== undefined) next[pane.id] = size;
      rest.delete(pane.id);
    }
    trace('layout', `pane strip: ${moved.map((pane) => `${pane.id} ${next[pane.id]}`).join(', ')}`);
    hold(rest);
    if (sizes === undefined) setOwn(next);
    onSizesChange?.(next);
  };
  const onResized = useRef(settle);
  useLayoutEffect(() => {
    onResized.current = settle;
  });
  useEffect(
    () =>
      store.events.on('seam.resized', ({ parentId, resized }) => {
        if (parentId === zone) onResized.current(resized);
      }),
    [store, zone],
  );

  const roomChanged = (length: number) => {
    now.current.length = length;
    if (unit === 'share' || now.current.held.size === 0) return;
    const at = sized();
    const next = regrown(
      now.current.held,
      at,
      leftToFill(length, at, now.current.held) - now.current.left,
    );
    if (next !== now.current.held) hold(next);
  };

  const config = useMemo(() => ({ axis, resizeMode: 'neighbor', fill: true }), [axis]);
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <Zone
          id={zone}
          strategyId="strip"
          config={config}
          className={className ? `windease-zone ${className}` : 'windease-zone'}
          affordances
          {...(style ? { style } : null)}
          {...(viewport ? { viewport } : null)}
          {...(scrollRef ? { scrollRef } : null)}
        >
          {panes.map((pane, order) => (
            <Pane
              key={pane.id}
              id={nodeId(pane.id)}
              pane={pane}
              order={order}
              side={side}
              unit={unit}
              size={drawnSize(held, pane.id, chosenOf(pane))}
              onProposal={(next) =>
                propose(pane, proposedSize(next, side, unit, now.current.length))
              }
              onExtent={(extent) => {
                if (extent === undefined) extents.current.delete(pane.id);
                else extents.current.set(pane.id, extent);
              }}
            />
          ))}
          <StripRoom
            side={side}
            shown={panes.map((p) => (p.hidden ? '-' : p.folded ? 'f' : 'o')).join('')}
            onChange={roomChanged}
          />
        </Zone>
      </StrategyRegistryProvider>
    </Provider>
  );
}
