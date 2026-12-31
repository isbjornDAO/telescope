"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSignIn } from "@/components/sign-in/context";

/** The sign-in window opens on its own, not under one of ours. What was open comes back once somebody has signed in. */
export function useStepAside(me: string | null) {
  const signIn = useSignIn();
  const [aside, setAside] = useState(false);
  useEffect(() => { if (me) setAside(false); }, [me]);
  const comeBack = useCallback(() => setAside(false), []);
  return { aside, comeBack, signIn: useMemo(() => ({ ...signIn, open: () => { setAside(true); signIn.open(); } }), [signIn]) };
}
