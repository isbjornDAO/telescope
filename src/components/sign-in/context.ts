"use client";

import { createContext, useContext } from "react";

/**
 * Signing in, whichever service is behind it.
 *
 * With a Privy key, people use Google, an email code or a wallet. Without one,
 * the site falls back to wallets only. Everything else on the site talks to
 * this, never to Privy or RainbowKit directly.
 */
export interface SignIn {
  /** Opens the sign-in window. */
  open: () => void;
  /** Signs the person out of the wallet or account. */
  leave: () => Promise<void>;
  /** Signs the site's own sign-in message. Silent for Google and email accounts. */
  signMessage: (message: string) => Promise<string>;
  /** Still working out whether someone is signed in. */
  pending: boolean;
  /** The name to show on the person's own button. Never sent anywhere. */
  label: string | null;
}

export const SignInContext = createContext<SignIn>({
  open: () => {},
  leave: async () => {},
  signMessage: async () => {
    throw new Error("Sign-in is not ready yet.");
  },
  pending: true,
  label: null,
});

export const useSignIn = () => useContext(SignInContext);
