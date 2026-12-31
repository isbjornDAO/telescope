"use client";

import { Check, Plus } from "lucide-react";
import { useFollowing } from "@/lib/follow";

export function FollowButton({ id, name, small }: { id: string; name: string; small?: boolean }) {
  const { following, toggle } = useFollowing();
  const on = following.includes(id);
  const Icon = on ? Check : Plus;
  return (
    <button type="button" className={small ? "follow small" : "follow"} aria-pressed={on} aria-label={`Follow ${name}`} onClick={() => toggle(id)}>
      <Icon className="h-4 w-4" aria-hidden="true" /> {on ? "Following" : "Follow"}
    </button>
  );
}
