"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, Copy } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

/** Discord's "View Channels", nothing more: enough to read scheduled events, not to post. */
const VIEW_ONLY = "1024";

/** Any Discord server can put its events on the calendar by letting our bot read them. */
export function AddDiscordServerDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [copied, setCopied] = useState(false);
  const { data: invite, isLoading } = useQuery({
    queryKey: ["discord", "invite"],
    enabled: open,
    staleTime: Infinity,
    queryFn: async (): Promise<string | null> => {
      const res = await fetch("/api/discord/bot-info");
      const { clientId } = res.ok ? await res.json() : { clientId: null };
      return clientId ? `https://discord.com/api/oauth2/authorize?client_id=${encodeURIComponent(clientId)}&permissions=${VIEW_ONLY}&scope=bot%20applications.commands` : null;
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="happening">
        <DialogTitle>Add your events</DialogTitle>
        <DialogDescription className="happening-text">
          Invite our bot to your Discord server. Events you schedule there show up here by themselves. It can see your events. It can't post.
        </DialogDescription>
        {invite ? (
          <div className="story-actions">
            <a href={invite} target="_blank" rel="noreferrer" className={buttonVariants()}>Choose your server</a>
            <Button
              type="button"
              variant="plain"
              onClick={() => navigator.clipboard.writeText(invite).then(() => setCopied(true))}
            >
              {copied ? <Check aria-hidden /> : <Copy aria-hidden />} {copied ? "Copied" : "Copy the link for your admin"}
            </Button>
          </div>
        ) : (
          <p className="fine">{isLoading ? "One moment…" : "The bot is not switched on yet. Ask us on Discord and we will add your events."}</p>
        )}
      </DialogContent>
    </Dialog>
  );
}
