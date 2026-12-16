import { createElement, type ReactElement, useEffect, useId, useState } from 'react';
import type { Size } from '../../layout-types.js';
import { asNodeId } from '../../node.js';
import {
  type Preset,
  type PresetData,
  type PresetNode,
  presetProperties,
  presetToStore,
  presetTree,
} from '../../nuts/preset.js';
import { Panel, useStore, Zone } from '../index.js';
import { type MapContentInsets, StrategyMap } from './StrategyMap.js';

/** Children shown per container before a listing elides the rest. */
const SHOWN_CHILDREN = 8;

/** The props one preset node becomes, shared by the element tree and the listing. */
function nodeProps(
  node: PresetNode,
  parentId: string | undefined,
  preset: Preset,
  shownSlot?: number,
) {
  const props: Record<string, unknown> = {};
  if (node.strategy) {
    if (parentId !== undefined) props.parentId = parentId;
    props.id = node.id;
    props.kind = node.kind ?? 'group';
    props.strategyId = node.strategy;
    if (node.strategy === 'strip') props.affordances = true;
    if (node.allowsPinning !== undefined) props.allowsPinning = node.allowsPinning;
    if (node.autoPrune !== undefined) props.autoPrune = node.autoPrune;
    if (node.autoUnsplit !== undefined) props.autoUnsplit = node.autoUnsplit;
    if (node.config && Object.keys(node.config).length > 0) props.config = node.config;
    if (node.state !== undefined) props.state = node.state;
    if (parentId === undefined) props.viewport = preset.viewport;
  } else {
    props.id = node.id;
    if (node.kind !== undefined && node.kind !== 'panel') props.kind = node.kind;
  }
  if (node.hints) props.hints = node.hints;
  const { pinned, ...placement } = node.placement ?? {};
  if (Object.keys(placement).length > 0) props.placement = placement;
  if (pinned !== undefined) {
    props.pinned = typeof pinned === 'number' ? (shownSlot ?? pinned) : pinned;
  }
  if (node.meta) props.meta = node.meta;
  if (node.lock !== undefined) props.lock = node.lock;
  if (node.hidden !== undefined) props.hidden = node.hidden;
  return props;
}

/**
 * The preset as declarative windease JSX, mechanics and data merged — the
 * same tree {@link presetJsx} prints, so the listing is exactly what renders.
 */
export function presetElement(preset: Preset): ReactElement {
  const build = (node: PresetNode, parentId?: string): ReactElement => {
    const props = nodeProps(node, parentId, preset);
    const typed = {
      ...props,
      key: node.id,
      id: asNodeId(node.id),
      ...(props.parentId !== undefined ? { parentId: asNodeId(String(props.parentId)) } : {}),
    };
    if (!node.strategy) return createElement(Panel, typed as never);
    return createElement(
      Zone,
      typed as never,
      ...(node.children ?? []).map((c) => build(c, node.id)),
    );
  };
  const tree = build(presetTree(preset));
  const focus = preset.data?.initialFocus;
  return focus === undefined ? tree : <PresetInitialFocus id={focus}>{tree}</PresetInitialFocus>;
}

function PresetInitialFocus({ id, children }: { id: string; children: ReactElement }) {
  const store = useStore();
  useEffect(() => {
    store.focusNode(asNodeId(id));
  }, [store, id]);
  return children;
}

/** Source text for {@link presetElement}, eliding long child lists. */
export function presetJsx(preset: Preset, shown = SHOWN_CHILDREN): string {
  const lines: string[] = [];
  const limit = Math.max(1, Math.trunc(shown));
  const focus = preset.data?.initialFocus;
  const containsFocus = (node: PresetNode): boolean =>
    node.id === focus || (node.children?.some(containsFocus) ?? false);
  let resolved: ReturnType<typeof presetToStore> | undefined;
  const emit = (node: PresetNode, depth: number, parentId?: string, shownSlot?: number) => {
    const pad = '  '.repeat(depth);
    const tag = node.strategy ? 'Zone' : 'Panel';
    const attrs = Object.entries(nodeProps(node, parentId, preset, shownSlot)).map(
      ([key, value]) => {
        if (key === 'id' || key === 'parentId')
          return `${key}={asNodeId(${literal(value, 0, Infinity)})}`;
        if (typeof value === 'string' && !/["&<>\r\n\t]/.test(value)) return `${key}="${value}"`;
        return `${key}={${literal(value, 0, Infinity)}}`;
      },
    );
    const children = node.children ?? [];
    const selfClosing = !node.strategy || children.length === 0;
    const close = selfClosing ? ' />' : '>';
    const oneLine = `${pad}<${tag} ${attrs.join(' ')}${close}`;
    if (oneLine.length <= 100 && !oneLine.includes('\n')) lines.push(oneLine);
    else {
      lines.push(`${pad}<${tag}`);
      for (const a of attrs) lines.push(`${pad}  ${a.replaceAll('\n', `\n${pad}  `)}`);
      lines.push(`${pad}${close.trim()}`);
    }
    if (selfClosing) return;
    if (children.length <= limit) {
      for (const child of children) emit(child, depth + 1, node.id);
    } else {
      let ordered = children;
      if (
        node.allowsPinning !== false &&
        children.some((child) => typeof child.placement?.pinned === 'number')
      ) {
        resolved ??= presetToStore(preset);
        const byId = new Map(children.map((child) => [child.id, child]));
        const order = resolved.getContainerViewTruth(asNodeId(node.id))?.childOrder ?? [];
        ordered = order.map((id) => byId.get(id)!);
      }
      const last = ordered.length - 1;
      const included = new Set([...ordered.slice(0, limit - 1).keys(), last]);
      const active = node.strategy === 'stack' ? node.config?.activeId : undefined;
      const activeIndex = ordered.findIndex((child) => child.id === active);
      if (activeIndex >= 0 && !included.has(activeIndex)) {
        included.delete(limit === 1 ? last : limit - 2);
        included.add(activeIndex);
      }
      if (focus !== undefined) {
        const focusedBranch = ordered.findIndex(containsFocus);
        if (focusedBranch >= 0) included.add(focusedBranch);
      }
      const omitted = (count: number) => {
        if (count > 0) lines.push(`${pad}  {/* …${count} more like these */}`);
      };
      let after = 0;
      const shownIndices = [...included].sort((a, b) => a - b);
      for (const [slot, at] of shownIndices.entries()) {
        omitted(at - after);
        // Bind explicit pins to the compressed slots in the displayed order.
        emit(ordered[at]!, depth + 1, node.id, node.allowsPinning === false ? undefined : slot);
        after = at + 1;
      }
      omitted(ordered.length - after);
    }
    lines.push(`${pad}</${tag}>`);
  };
  emit(presetTree(preset), 0);
  if (focus !== undefined) {
    lines.push(
      '',
      `// After mounting the tree: store.focusNode(asNodeId(${literal(focus, 0, Infinity)}));`,
    );
  }
  return lines.join('\n');
}

/** `value` (a preset, its mechanics, its data) as a JS literal, eliding long child lists. */
export function presetLiteral(value: unknown, shown = SHOWN_CHILDREN): string {
  return literal(value, 0, shown);
}

/** `data` without its `css`, or undefined when it holds nothing to show. */
function dataShown(data: PresetData | undefined): Omit<PresetData, 'css'> | undefined {
  const { css: _css, ...rest } = data ?? {};
  const shown = Object.fromEntries(
    Object.entries(rest).filter(([, v]) => v !== undefined && Object.keys(v).length > 0),
  );
  return Object.keys(shown).length > 0 ? shown : undefined;
}

const IDENT = /^[A-Za-z_$][\w$]*$/;

type Listing = 'all' | 'node' | 'data' | 'data-children';

function literal(value: unknown, depth: number, shown: number, listing: Listing = 'all'): string {
  if (value === undefined) return 'undefined';
  if (typeof value === 'string')
    return `'${JSON.stringify(value).slice(1, -1).replaceAll("'", "\\'")}'`;
  if (typeof value === 'number') {
    if (Number.isNaN(value)) return 'NaN';
    if (!Number.isFinite(value)) return value > 0 ? 'Infinity' : '-Infinity';
    return String(value);
  }
  if (typeof value !== 'object' || value === null) return String(value);
  const pad = '  '.repeat(depth + 1);
  const end = '  '.repeat(depth);
  if (Array.isArray(value)) {
    const elided = value.length > shown;
    const items = elided ? value.slice(0, shown - 1) : value;
    const parts = items.map((v) => literal(v, depth + 1, shown, listing));
    if (elided) {
      parts.push(
        `/* …${value.length - shown} more */ ${literal(value.at(-1), depth + 1, shown, listing)}`,
      );
    }
    const flat = `[${parts.join(', ')}]`;
    if (flat.length <= 72 && !flat.includes('\n')) return flat;
    return `[\n${parts.map((p) => `${pad}${p},`).join('\n')}\n${end}]`;
  }
  const parts = Object.entries(value).map(([key, entry]) => {
    const property =
      key === '__proto__' ? "['__proto__']" : IDENT.test(key) ? key : literal(key, 0, shown);
    if (listing === 'data' && key === 'children')
      return `${property}: ${literal(entry, depth + 1, shown, 'data-children')}`;
    if (listing === 'data-children' || (listing === 'node' && key === 'children'))
      return `${property}: ${literal(entry, depth + 1, shown, 'node')}`;
    return `${property}: ${literal(entry, depth + 1, listing === 'all' ? shown : Infinity)}`;
  });
  const flat = `{ ${parts.join(', ')} }`;
  if (parts.length === 0) return '{}';
  if (flat.length <= 72 && !flat.includes('\n')) return flat;
  return `{\n${parts.map((p) => `${pad}${p},`).join('\n')}\n${end}}`;
}

const TABS = [
  ['properties', 'Properties'],
  ['jsx', 'JSX'],
  ['mechanics', 'Mechanics'],
  ['data', 'Data'],
] as const;
type Tab = (typeof TABS)[number][0];

/**
 * Tabs under an Exotic story: what the preset exercises, derived from its
 * tree; the JSX that builds it; and its two halves, the product's layout
 * mechanics and the sample content laid out with them.
 */
export function PresetCode({
  preset,
  viewport,
  contentInsets,
}: {
  preset: Preset;
  viewport?: Size;
  contentInsets?: MapContentInsets | undefined;
}) {
  const [tab, setTab] = useState<Tab>('properties');
  const idPrefix = useId();
  const panelId = `${idPrefix}-panel`;
  const tabId = (tab: Tab) => `${idPrefix}-tab-${tab}`;
  return (
    <section className="preset-code" aria-label="Preset details">
      <div className="preset-code__tabs" role="tablist">
        {TABS.map(([id, label], index) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={tabId(id)}
            aria-selected={tab === id}
            aria-controls={panelId}
            tabIndex={tab === id ? 0 : -1}
            className="preset-code__tab"
            onClick={() => setTab(id)}
            onKeyDown={(event) => {
              let next: number;
              switch (event.key) {
                case 'ArrowRight':
                  next = (index + 1) % TABS.length;
                  break;
                case 'ArrowLeft':
                  next = (index + TABS.length - 1) % TABS.length;
                  break;
                case 'Home':
                  next = 0;
                  break;
                case 'End':
                  next = TABS.length - 1;
                  break;
                default:
                  return;
              }
              event.preventDefault();
              setTab(TABS[next]![0]);
              event.currentTarget.parentElement
                ?.querySelectorAll<HTMLButtonElement>('[role="tab"]')
                [next]?.focus();
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <div
        key={tab}
        id={panelId}
        role="tabpanel"
        // biome-ignore lint/a11y/noNoninteractiveTabindex: The scrollable listing needs a keyboard scrolling target.
        tabIndex={0}
        aria-labelledby={tabId(tab)}
        className={`preset-code__panel preset-code__panel--${tab}`}
        data-testid="preset-code"
      >
        {tab === 'properties' ? (
          <>
            <StrategyMap
              rootId={preset.mechanics.id}
              viewport={viewport ?? preset.viewport}
              contentInsets={contentInsets}
            />
            <table className="preset-code__properties">
              <tbody>
                {presetProperties(preset).map(({ label, value }) => (
                  <tr key={label}>
                    <th scope="row">{label}</th>
                    <td>{value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        ) : tab === 'data' ? (
          <PresetDataListing data={preset.data} />
        ) : (
          <pre className="preset-code__listing">
            <code>
              {tab === 'jsx'
                ? presetJsx(preset)
                : literal(preset.mechanics, 0, SHOWN_CHILDREN, 'node')}
            </code>
          </pre>
        )}
      </div>
    </section>
  );
}

function PresetDataListing({ data }: { data: PresetData | undefined }) {
  const shown = dataShown(data);
  if (!shown && !data?.css) return <p className="preset-code__empty">No sample data</p>;
  return (
    <>
      {shown && (
        <pre className="preset-code__listing">
          <code>{literal(shown, 0, SHOWN_CHILDREN, 'data')}</code>
        </pre>
      )}
      {data?.css && (
        <pre className="preset-code__listing preset-code__css">
          <code>{data.css}</code>
        </pre>
      )}
    </>
  );
}
