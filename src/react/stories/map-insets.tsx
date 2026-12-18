import {
  createContext,
  type ReactNode,
  type RefObject,
  useCallback,
  useContext,
  useLayoutEffect,
  useState,
} from 'react';

interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export type MapContentInsets = Readonly<Record<string, Insets>>;

const EDGES = ['top', 'right', 'bottom', 'left'] as const;
const same = (a: Insets | undefined, b: Insets) =>
  a !== undefined && EDGES.every((edge) => Math.abs(a[edge] - b[edge]) < 0.01);

const Report = createContext<((id: string, insets: Insets) => void) | null>(null);
const Reported = createContext<MapContentInsets>({});

/** Carries what each group's chrome measures to the layout map drawn beside the live layout. */
export function MapInsetsProvider({ children }: { children: ReactNode }) {
  const [insets, setInsets] = useState<MapContentInsets>({});
  const report = useCallback(
    (id: string, next: Insets) =>
      setInsets((held) => (same(held[id], next) ? held : { ...held, [id]: next })),
    [],
  );
  return (
    <Report.Provider value={report}>
      <Reported.Provider value={insets}>{children}</Reported.Provider>
    </Report.Provider>
  );
}

export const useMapInsets = () => useContext(Reported);

/**
 * Measures the room a group's chrome takes between `frame`, which fills the
 * rect its parent placed, and `body`, whose content box its children lay out
 * in. They are one element when the chrome is only a border.
 */
export function useReportMapInsets(
  id: string,
  frame: RefObject<HTMLElement | null>,
  body: RefObject<HTMLElement | null>,
): void {
  const report = useContext(Report);
  useLayoutEffect(() => {
    const outer = frame.current;
    const inner = body.current;
    if (!report || !outer || !inner) return;
    const observer = new ResizeObserver(() => {
      const f = outer.getBoundingClientRect();
      const b = inner.getBoundingClientRect();
      const left = b.left - f.left + inner.clientLeft;
      const top = b.top - f.top + inner.clientTop;
      report(id, {
        top,
        left,
        right: f.right - b.right + inner.offsetWidth - inner.clientWidth - inner.clientLeft,
        bottom: f.bottom - b.bottom + inner.offsetHeight - inner.clientHeight - inner.clientTop,
      });
    });
    observer.observe(outer);
    observer.observe(inner);
    return () => observer.disconnect();
  }, [report, id, frame, body]);
}
