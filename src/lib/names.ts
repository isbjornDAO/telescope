/** The name people choose for themselves. The server checks the same rule. */
export const HANDLE_RE = /^[a-z0-9_]{3,24}$/;

/** What somebody types, turned into a name that fits: "Māia Rose" becomes maia_rose. */
export const cleanName = (typed: string) =>
  typed
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[\s-]+/g, "_")
    .replace(/[^a-z0-9_]/g, "")
    .slice(0, 24);
