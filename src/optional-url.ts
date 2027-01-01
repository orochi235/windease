/** The URL constructor is supplied by the host, including in headless runtimes. */
export const HostURL = typeof URL === 'undefined' ? undefined : URL;

export function isURL(value: unknown): value is URL {
  return HostURL !== undefined && value instanceof HostURL;
}
