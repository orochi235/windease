import {
  type CSSProperties,
  type ReactNode,
  useContext,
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
import { type LayoutInfo, useLayoutContext, useLayoutForSelf } from '../LayoutContext.js';
import { Provider } from '../Provider.js';
import { Panel, Zone } from '../presets/index.js';
import { ResizeGestureContext } from '../resize-gesture.js';
import { StrategyRegistryProvider } from '../strategies.js';
import {
  drawnSize,
  type HeldSize,
  type HeldSizes,
  leftToFill,
  reconcileHeld,
  regrown,
  type SizedPane,
} from './held-sizes.js';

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

type StripUnit = NonNullable<PaneStripProps['unit']>;

function toPixels(size: number, unit: StripUnit, length: number): number {
  return unit === 'share' ? size * length : size;
}

function fromPixels(size: number, unit: StripUnit, length: number): number {
  return unit === 'share' ? size / length : size;
}

interface PaneProps {
  id: NodeId;
  pane: StripPane;
  order: number;
  side: 'w' | 'h';
  size: number | undefined;
  onProposal: (next: Readonly<Record<string, unknown>>) => void;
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

function Pane({ id, pane, order, side, size, onProposal }: PaneProps) {
  const { title, min = 0, max, fill = false, folded = false, hidden = false } = pane;
  // Held steady between renders, since the panel reconciles each new object into the store.
  const meta = useMemo(() => ({ title }), [title]);
  const placement = useMemo(() => {
    if (folded) return { fill: undefined, size: undefined, share: undefined };
    if (fill) return { fill: true, size: undefined, share: undefined };
    if (size === undefined) return { fill: undefined, size: undefined, share: undefined };
    return { fill: undefined, size: { [side]: size }, share: undefined };
  }, [fill, folded, side, size]);
  const hints = useMemo(() => {
    const limit = (extent: number) => ({ w: 0, h: 0, [side]: extent });
    return {
      ...(folded ? { sizing: { [side]: 'content' as const } } : null),
      minSize: limit(folded ? 0 : min),
      maxSize: { w: UNCAPPED, h: UNCAPPED, [side]: (folded ? undefined : max) ?? UNCAPPED },
    };
  }, [folded, max, min, side]);
  const extent = useLayoutForSelf(id)?.[side];
  const content = useContentOncePlaced(pane.content, hidden, extent !== undefined);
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

/** Observe the placement snapshot after it has been published to the panes. */
function StripRoom({ onChange }: { onChange: (layout: LayoutInfo, resizing: boolean) => void }) {
  const layout = useLayoutContext();
  const resizing = useContext(ResizeGestureContext);
  useLayoutEffect(() => onChange(layout, resizing));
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
  const [measuredLength, setMeasuredLength] = useState(0);
  const length = viewport?.[side] ?? measuredLength;
  const [own, setOwn] = useState({ unit, sizes: NO_SIZES });
  const ownSizes = useMemo(() => {
    if (unit === own.unit || length <= 0) return own.sizes;
    return Object.fromEntries(
      Object.entries(own.sizes).map(([id, size]) => [
        id,
        fromPixels(toPixels(size, own.unit, length), unit, length),
      ]),
    );
  }, [own, unit, length]);
  useLayoutEffect(() => {
    if (own.unit !== unit && length > 0) setOwn({ unit, sizes: ownSizes });
  }, [own.unit, unit, length, ownSizes]);
  const chosen = sizes ?? (own.unit !== unit && length <= 0 ? NO_SIZES : ownSizes);
  const [held, setHeld] = useState<HeldSizes>(() => new Map());
  const chosenOf = (pane: StripPane) =>
    Object.hasOwn(chosen, pane.id) ? chosen[pane.id] : pane.size;

  const pixelsOf = (choice: number | undefined, viewportLength = length) =>
    choice === undefined || (unit === 'share' && viewportLength <= 0)
      ? undefined
      : toPixels(choice, unit, viewportLength);

  // Every proposal of one seam movement comes before the next render, so each builds on what this holds.
  const gesture = useRef<{ held: HeldSizes; left: number } | null>(null);
  const pending = useRef<{
    held: HeldSizes;
    left: number;
    choices: Map<string, number | undefined>;
  } | null>(null);
  const now = useRef({
    held,
    resizing: false,
    length,
    unit,
    left: Number.POSITIVE_INFINITY,
    placements: undefined as LayoutInfo['placements'] | undefined,
    panes,
    chosen,
  });
  const hold = (next: HeldSizes) => {
    now.current.held = next;
    setHeld(next);
  };
  const sized = (): SizedPane[] =>
    panes.map((pane) => ({
      id: pane.id,
      sizeless: !!pane.fill || !!pane.hidden,
      chosen: chosenOf(pane),
      pixels: pixelsOf(chosenOf(pane), now.current.length),
      ...(pane.folded
        ? { extent: now.current.placements?.get(nodeId(pane.id))?.[side] ?? 0 }
        : null),
    }));

  const propose = (pane: StripPane, size: number | undefined) => {
    if (pane.fill || pane.folded) return;
    if (!gesture.current) {
      gesture.current = { held: now.current.held, left: now.current.left };
      pending.current = null;
    }
    hold(new Map(now.current.held).set(pane.id, { size, over: chosenOf(pane) }));
    now.current.left = leftToFill(now.current.length, sized(), now.current.held);
    if (size !== undefined) onSizing?.(pane.id, fromPixels(size, unit, now.current.length));
  };

  const settle = (resized: readonly NodeId[]) => {
    const moved = panes.filter((pane) => !pane.fill && resized.includes(nodeId(pane.id)));
    const before = gesture.current;
    gesture.current = null;
    if (moved.length === 0) return;
    const next = { ...chosen };
    const rest = new Map(now.current.held);
    for (const pane of moved) {
      const choice = chosenOf(pane);
      const size = drawnSize(rest, pane.id, choice, pixelsOf(choice, now.current.length));
      if (size !== undefined)
        Object.defineProperty(next, pane.id, {
          value: fromPixels(size, unit, now.current.length),
          enumerable: true,
          writable: true,
          configurable: true,
        });
      rest.delete(pane.id);
    }
    trace('layout', `pane strip: ${moved.map((pane) => `${pane.id} ${next[pane.id]}`).join(', ')}`);
    if (sizes === undefined) {
      hold(rest);
      setOwn({ unit, sizes: next });
    } else if (before) {
      pending.current = {
        held: rest,
        left: now.current.left,
        choices: new Map(moved.map((pane) => [pane.id, chosenOf(pane)])),
      };
      now.current.left = before.left;
      hold(before.held);
    }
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

  const roomChanged = (layout: LayoutInfo, resizing: boolean) => {
    const length = layout.viewport?.[side];
    if (length === undefined) return;
    const previous = now.current;
    const changed =
      previous.length !== length ||
      previous.panes !== panes ||
      previous.chosen !== chosen ||
      (previous.held.size > 0 &&
        previous.placements !== layout.placements &&
        panes.some((pane) => {
          if (!pane.folded || pane.hidden) return false;
          const id = nodeId(pane.id);
          return previous.placements?.get(id)?.[side] !== layout.placements.get(id)?.[side];
        }));
    if (!resizing && previous.resizing && gesture.current) {
      hold(gesture.current.held);
      previous.left = gesture.current.left;
      gesture.current = null;
    }
    previous.resizing = resizing;
    const inputsChanged = previous.panes !== panes || previous.chosen !== chosen;
    const shrunk = length < previous.length;
    if (viewport === undefined && previous.length !== length) setMeasuredLength(length);
    previous.length = length;
    previous.placements = layout.placements;
    previous.panes = panes;
    previous.chosen = chosen;
    if (previous.unit !== unit && length > 0) {
      const lastUnit = previous.unit;
      previous.unit = unit;
      pending.current = null;
      if (previous.held.size)
        hold(
          new Map(
            [...previous.held].map(([id, { size, over }]) => [
              id,
              {
                size,
                over:
                  over === undefined
                    ? undefined
                    : fromPixels(toPixels(over, lastUnit, length), unit, length),
              },
            ]),
          ),
        );
    }
    if (!changed) return;
    if (!previous.held.size && !pending.current && !gesture.current) return;
    const at = sized();
    if (inputsChanged) {
      const release = pending.current;
      if (release) {
        for (const { id, chosen } of at) {
          if (release.choices.has(id) && release.choices.get(id) !== chosen) {
            hold(release.held);
            previous.left = release.left;
            pending.current = null;
            break;
          }
        }
        if (pending.current) {
          const present = new Set(at.map(({ id }) => id));
          for (const id of release.choices.keys()) {
            if (!present.has(id)) release.choices.delete(id);
          }
          if (!release.choices.size) pending.current = null;
          else release.held = reconcileHeld(release.held, at);
        }
      }
      if (gesture.current) gesture.current.held = reconcileHeld(gesture.current.held, at);
      const live = reconcileHeld(previous.held, at);
      if (live !== previous.held) hold(live);
    }
    if (!previous.held.size) return;
    if (unit === 'share' && shrunk) {
      let clamped: Map<string, HeldSize> | undefined;
      for (const [id, held] of previous.held) {
        const ceiling = pixelsOf(held.over, length);
        if (held.size !== undefined && ceiling !== undefined && held.size > ceiling) {
          clamped ??= new Map(previous.held);
          clamped.set(id, { ...held, size: ceiling });
        }
      }
      if (clamped) hold(clamped);
    }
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
              size={
                unit === 'share' && length <= 0
                  ? undefined
                  : drawnSize(held, pane.id, chosenOf(pane), pixelsOf(chosenOf(pane)))
              }
              onProposal={(next) =>
                propose(pane, (next.size as Partial<Record<'w' | 'h', number>> | undefined)?.[side])
              }
            />
          ))}
          <StripRoom onChange={roomChanged} />
        </Zone>
      </StrategyRegistryProvider>
    </Provider>
  );
}
