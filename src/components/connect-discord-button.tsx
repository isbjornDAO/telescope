"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { signIn, useSession } from "next-auth/react";
import { Button } from "./ui/button";
import { useToast } from "@/hooks/use-toast";

/** Set before leaving for Discord, so the way back knows it was asked for. */
const ASKED = "pendingDiscordConnection";

/** Signs you in to Discord, then ties that account to the wallet you are already signed in with. No second signature. */
export function ConnectDiscordButton({ onDone }: { onDone?: () => void }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const discord = useSession().data?.discordUser?.id;

  useEffect(() => {
    if (!discord || !localStorage.getItem(ASKED)) return;
    localStorage.removeItem(ASKED);
    fetch("/api/connect-discord", { method: "POST" })
      .then(async (answer) => {
        if (!answer.ok) throw new Error((await answer.json().catch(() => null))?.error);
        toast({ title: "Discord connected" });
        // It can bring a name and a picture, and the top corner shows both.
        void qc.invalidateQueries({ queryKey: ["world"] });
        void qc.invalidateQueries({ queryKey: ["userStats"] });
        onDone?.();
      })
      .catch((error: Error) => toast({ title: "Discord was not connected", description: error.message || "Try again.", variant: "destructive" }));
    // Once per return from Discord: the mark above is gone after the first run.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [discord]);

  const connect = () => {
    localStorage.setItem(ASKED, "1");
    void signIn("discord", { callbackUrl: window.location.pathname });
  };

  return <Button type="button" variant="plain" size="sm" onClick={connect}>Connect Discord</Button>;
}
