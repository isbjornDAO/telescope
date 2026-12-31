/** What you follow is named by its id: an organisation's, or a person's address. */
export const isPerson = (id: string) => /^0x[0-9a-f]{40}$/i.test(id);
