import type { PlacedRect, Rect } from '../layout-types.js';
import { type LinearTransform, transformedPlacementBounds, turnedMatrix } from '../view-dom.js';

/** A container's own coordinates in the root's: where its origin lands, and the turns around it. */
export interface TurnedFrame {
  x: number;
  y: number;
  /** Absent while nothing around it is turned. */
  matrix?: LinearTransform;
}

const UNTURNED: LinearTransform = { a: 1, b: 0, c: 0, d: 1 };

/** The bounds `rect`, placed in `frame`, is drawn within, in root coordinates. */
export function drawnBounds(frame: TurnedFrame, rect: PlacedRect): Rect {
  const bounds =
    frame.matrix || rect.turn
      ? transformedPlacementBounds(frame.matrix ?? UNTURNED, rect)
      : { x: rect.x, y: rect.y, w: rect.w, h: rect.h };
  return { ...bounds, x: frame.x + bounds.x, y: frame.y + bounds.y, z: rect.z };
}

/** The coordinates a child placed at `rect` lays its own children out in. */
export function childFrame(frame: TurnedFrame, rect: PlacedRect): TurnedFrame {
  const { turn } = rect;
  if (!turn) return insetFrame(frame, rect.x, rect.y);
  const center = insetFrame(frame, rect.x + rect.w / 2, rect.y + rect.h / 2);
  const matrix = turnedMatrix(frame.matrix ?? UNTURNED, turn.deg);
  return insetFrame({ ...center, matrix }, -turn.w / 2, -turn.h / 2);
}

/** `frame` with its origin moved by a distance measured along its own axes. */
export function insetFrame(frame: TurnedFrame, x: number, y: number): TurnedFrame {
  const { matrix } = frame;
  if (!matrix) return { x: frame.x + x, y: frame.y + y };
  return {
    matrix,
    x: frame.x + matrix.a * x + matrix.c * y,
    y: frame.y + matrix.b * x + matrix.d * y,
  };
}

/** A `w` by `h` box filling `frame`, unturned about the center it is drawn around. */
export function unturnedBox(frame: TurnedFrame, w: number, h: number, z: number): Rect {
  if (!frame.matrix) return { x: frame.x, y: frame.y, z, w, h };
  const center = insetFrame(frame, w / 2, h / 2);
  return { x: center.x - w / 2, y: center.y - h / 2, z, w, h };
}
