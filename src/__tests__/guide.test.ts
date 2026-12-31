import type { EventView } from "@/lib/forum/types";
import { guide, onNow, SLOT, spanOf, watchEvent } from "@/lib/guide";
import type { Watch } from "@/lib/videos";

const HOUR = 2 * SLOT;
const now = new Date(2027, 1, 1, 12, 10).getTime();
const noon = new Date(2027, 1, 1, 12, 0).getTime();
const video = (id: string, channel = "oceans", at: string | null = null): Watch => ({ id, channel, url: `https://vimeo.com/${id}`, title: id, by: null, threadId: null, replies: 0, at });
const event = (id: string, from: number, to: number): EventView => ({ id, title: id, text: "", startsAt: new Date(from).toISOString(), endsAt: new Date(to).toISOString(), guest: null, team: null, streamUrl: null, threadId: id });

describe("the TV guide", () => {
  it("starts at this half hour and runs seven hours", () => {
    expect(spanOf([], now)).toEqual({ from: noon, to: noon + 7 * HOUR });
  });

  it("runs on to the end of tonight's last live event, and not to tomorrow's", () => {
    const tonight = event("tonight", noon + 9 * HOUR, noon + 10 * HOUR);
    const tomorrow = event("tomorrow", noon + 30 * HOUR, noon + 31 * HOUR);
    expect(spanOf([tonight, tomorrow], now).to).toBe(noon + 10 * HOUR);
  });

  it("plays a channel's videos in turn, the same for everybody", () => {
    const span = spanOf([], now);
    const [oceans] = guide([video("1"), video("2"), video("3")], [], span);
    const order = oceans.lines[0].map((s) => s.watch.id);
    expect(order).toHaveLength(14);
    expect(new Set(order.slice(0, 3)).size).toBe(3);
    expect(order.slice(3, 6)).toEqual(order.slice(0, 3));
    // An hour later the guide has moved on, and says the same about the same hour.
    const later = guide([video("1"), video("2"), video("3")], [], spanOf([], now + HOUR))[0].lines[0];
    expect(later[0]).toEqual(oceans.lines[0][2]);
  });

  it("puts a video on in the half hour it is shared", () => {
    const [oceans] = guide([video("new", "oceans", new Date(now).toISOString()), video("1"), video("2")], [], spanOf([], now));
    expect(oceans.lines[0][0].watch.id).toBe("new");
  });

  it("gives a channel with one video a single block", () => {
    expect(guide([video("1")], [], spanOf([], now))[0].lines[0]).toHaveLength(1);
  });

  it("puts live events on top, on two lines when they run at once", () => {
    const span = spanOf([], now);
    const [live, oceans] = guide([video("1")], [event("a", noon + HOUR, noon + 2 * HOUR), event("b", noon + HOUR, noon + 3 * HOUR), event("c", noon + 2 * HOUR, noon + 3 * HOUR), event("over", noon - 3 * HOUR, noon - 2 * HOUR)], span);
    expect(live.id).toBe("live");
    expect(live.lines.map((l) => l.map((s) => s.watch.id))).toEqual([["a", "c"], ["b"]]);
    expect(oceans.id).toBe("oceans");
  });
});

describe("the screen", () => {
  const channels = (events: EventView[], at = now) => guide([video("1"), video("2", "forests")], events, spanOf(events, at));

  it("shows a live event half an hour before it starts, and until it ends", () => {
    const events = [event("ama", noon + HOUR, noon + 2 * HOUR)];
    const on = (at: number) => onNow(channels(events, at), at)?.id;
    expect(on(noon)).not.toBe("ama");
    expect(on(noon + HOUR - SLOT)).toBe("ama");
    expect(on(noon + HOUR + SLOT)).toBe("ama");
    expect(on(noon + 2 * HOUR)).not.toBe("ama");
  });

  it("shows another channel every half hour otherwise", () => {
    expect(onNow(channels([]), now)?.channel).not.toBe(onNow(channels([], now + SLOT), now + SLOT)?.channel);
    expect(onNow([], now)).toBeUndefined();
  });

  it("says who is on", () => {
    expect(watchEvent({ ...event("ama", noon, noon + HOUR), guest: "Someone" }).by).toBe("Someone");
  });
});
