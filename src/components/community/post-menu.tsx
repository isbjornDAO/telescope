"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Ellipsis, Flag, Trash2 } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useActor } from "@/hooks/use-forum";
import { toast } from "@/hooks/use-toast";
import { worldFetch } from "@/hooks/use-world";

/** Your own words: take them back. Somebody else's: ask a moderator to look. */
export function PostMenu({ postId, mine }: { postId: string; mine: boolean }) {
  const { ready } = useActor();
  const qc = useQueryClient();
  const [sure, setSure] = useState(false);

  const act = async (work: () => Promise<unknown>, done: string) => {
    try {
      if (!(await ready())) return;
      await work();
      toast({ title: done });
      await qc.invalidateQueries({ queryKey: ["forum"] });
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : "That did not go through.", variant: "destructive" });
    }
  };

  return (
    <DropdownMenu onOpenChange={(open) => open && setSure(false)}>
      <DropdownMenuTrigger className={buttonVariants({ variant: "quiet", className: "post-menu" })} aria-label="More">
        <Ellipsis aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="post-menu-list">
        {mine ? (
          <DropdownMenuItem
            onSelect={(e) => {
              if (sure) return void act(() => worldFetch(`/api/forum/posts/${postId}`, { method: "DELETE" }), "Deleted");
              e.preventDefault();
              setSure(true);
            }}
          >
            <Trash2 aria-hidden="true" /> {sure ? "Tap again. It can't be undone." : "Delete"}
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem onSelect={() => void act(() => worldFetch("/api/forum/flags", { method: "POST", body: { postId } }), "Thanks. A moderator will look at it.")}>
            <Flag aria-hidden="true" /> Flag for a moderator
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
