"use client";

import { Globe, Lock } from "lucide-react";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger } from "@/components/ui/select";
import { EVERYONE, describeAudience, type Audience } from "@/lib/world/audience";

/**
 * Who can read what you are about to post. It already says "Anyone", so nobody
 * has to touch it to post. The choices are things a reader can prove, never
 * people: the author is usually hoping for readers they have not met yet.
 */
export interface AudienceOptions {
  factionSlug?: string | null;
  factionName?: string | null;
  regionSlug?: string | null;
  regionName?: string | null;
  /** The author is an Elder themself. */
  elder?: boolean;
}

function choicesFor({ factionSlug, factionName, regionSlug, regionName, elder }: AudienceOptions): { label: string; audience: Audience }[] {
  return [
    { label: "Anyone", audience: EVERYONE },
    { label: "People verified in person", audience: { kind: "attributes", require: [{ attr: "nodeType", atLeast: "ANCHOR" }] } },
    // You can only hand out a key to a door you are behind yourself.
    ...(elder ? [{ label: "Elders", audience: { kind: "attributes", require: [{ attr: "nodeType", atLeast: "ELDER" }] } as Audience }] : []),
    ...(factionSlug ? [{ label: factionName ?? factionSlug, audience: { kind: "attributes", require: [{ attr: "faction", slug: factionSlug }] } as Audience }] : []),
    ...(regionSlug ? [{ label: regionName ?? regionSlug, audience: { kind: "attributes", require: [{ attr: "region", slug: regionSlug }] } as Audience }] : []),
  ];
}

export function AudienceDropdown({ value, onChange, options = {}, className }: { value: Audience; onChange: (a: Audience) => void; options?: AudienceOptions; className?: string }) {
  const choices = choicesFor(options);
  const key = describeAudience(value);
  const label = choices.find((c) => describeAudience(c.audience) === key)?.label ?? key;
  const Icon = value.kind === "everyone" ? Globe : Lock;
  return (
    <Select value={key} onValueChange={(next) => onChange(choices.find((c) => describeAudience(c.audience) === next)?.audience ?? EVERYONE)}>
      <SelectTrigger className={className} aria-label={`Who can read this? ${label}`}>
        <Icon className="h-4 w-4 flex-shrink-0" aria-hidden />
        <span>{label}</span>
      </SelectTrigger>
      <SelectContent className="say-list">
        <SelectGroup>
          <SelectLabel>Who can read this?</SelectLabel>
          {choices.map((c) => (
            <SelectItem key={c.label} value={describeAudience(c.audience)}>{c.label}</SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}
