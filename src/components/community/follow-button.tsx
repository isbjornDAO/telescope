"use client";

import { Check, Plus } from "lucide-react";
import { usePublicTeams } from "@/hooks/use-forum";
import { useFollowing } from "@/lib/follow";
import { isPerson } from "@/lib/follow-id";

/** `id` is an organisation's, or a person's address. Nothing to follow while an organisation is not public here. */
export function FollowButton({ id, name, small }: { id: string; name: string; small?: boolean }) {
  const { follows, toggle } = useFollowing();
  const publicTeams = usePublicTeams();
  if (!isPerson(id) && !publicTeams.includes(id)) return null;
  const on = follows(id);
  const Icon = on ? Check : Plus;
  return (
    <button type="button" className={small ? "follow small" : "follow"} aria-pressed={on} aria-label={`Follow ${name}`} onClick={() => void toggle(id)}>
      <Icon className="h-4 w-4" aria-hidden="true" /> {on ? "Following" : "Follow"}
    </button>
  );
}
