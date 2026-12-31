/** Window IDs shaded by each desktop in this particular layout result. */
export const DESKTOP_SHADES = Symbol('desktopShades');

export interface DesktopShades {
  [DESKTOP_SHADES]?: ReadonlyMap<object, ReadonlySet<string>>;
}
