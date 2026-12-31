import { Tick } from "@/components/tick";
import { teamOf } from "@/lib/organisations";

/** The dark tick beside an organisation, once it has confirmed its page. */
export const OrgTick = ({ id, size }: { id: string; size?: number }) => (teamOf(id).confirmed ? <Tick kind="org" size={size} /> : null);
