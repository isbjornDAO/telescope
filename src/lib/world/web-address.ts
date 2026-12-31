import { z } from "zod";

/** A link someone else will click. Only web pages: `javascript:` and friends are valid URLs too. */
export const webAddress = z
  .string()
  .url("That is not a web address.")
  .refine((v) => /^https?:\/\//i.test(v), "Links start with https://");
