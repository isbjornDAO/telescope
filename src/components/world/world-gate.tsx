"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { useSignIn } from "@/components/sign-in/context";
import { useWorldSession } from "@/hooks/use-world";

/** Wraps anything that needs to know who you are. One tap, then it stays open. */
export function WorldGate({ children, message = "Sign in to take part.", compact }: { children: ReactNode; message?: ReactNode; compact?: boolean }) {
  const s = useWorldSession();
  const { open } = useSignIn();
  if (s.isLoading) return compact ? null : <i className="waiting" aria-label="One moment" />;
  if (s.isConnected && s.isSignedIn) return <>{children}</>;
  return (
    <div className="nothing">
      <p>{s.mismatch ? "Your account changed. Sign in again with this one." : s.isConnected ? "Sign in to carry on." : message}</p>
      {s.signIn.error && <p role="alert" className="said-error">{(s.signIn.error as Error).message}</p>}
      <Button type="button" onClick={() => (s.isConnected ? s.signIn.mutate() : open())} disabled={s.signIn.isPending}>
        {s.signIn.isPending ? "One moment…" : s.isConnected ? "Sign in" : "Connect"}
      </Button>
    </div>
  );
}
