"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Ellipsis, Flag, Pin, Trash2 } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useCommunities } from "@/components/community/communities";
import { useActor } from "@/hooks/use-forum";
import { toast } from "@/hooks/use-toast";
import { worldFetch } from "@/hooks/use-world";

/** Your own words: take them back. Somebody else's: ask a moderator to look. */
export function PostMenu({ postId, mine, thread }: { postId: string; mine: boolean; /** The conversation this post starts. */ thread?: { id: string; pinned: boolean; board: string } }) {
  const { ready } = useActor();
  const qc = useQueryClient();
  const [sure, setSure] = useState(false);
  const here = useCommunities();
  const { me } = useActor();
  const runs = Boolean(thread && (me?.isAdmin || here.find((c) => c.name === thread.board)?.mod));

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
        {runs && (
          <>
            <DropdownMenuItem onSelect={() => void act(() => worldFetch(`/api/forum/threads/${thread!.id}`, { method: "PATCH", body: { pinned: !thread!.pinned } }), thread!.pinned ? "Unpinned" : "Pinned to the top")}>
              <Pin aria-hidden="true" /> {thread!.pinned ? "Unpin" : "Pin to the top"}
            </DropdownMenuItem>
            {!mine && (
              <DropdownMenuItem onSelect={() => void act(() => worldFetch("/api/forum/flags", { method: "PATCH", body: { postId, keep: false } }), "Taken down")}>
                <Trash2 aria-hidden="true" /> Take it down
              </DropdownMenuItem>
            )}
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
