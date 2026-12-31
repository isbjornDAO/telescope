/** What a link to a profile calls the person before anything has loaded: the name in it, or a short address. */
export function nameInLink(param: string): string {
  const key = decodeURIComponent(param);
  return /^0x[0-9a-f]{40}$/i.test(key) ? `${key.slice(0, 6)}…${key.slice(-4)}` : key;
}
