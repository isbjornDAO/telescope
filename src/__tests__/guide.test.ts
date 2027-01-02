import type { EventView } from "@/lib/forum/types";
import { eventNow, films, SLOT, watchEvent } from "@/lib/guide";
import type { Watch } from "@/lib/videos";

const HOUR = 2 * SLOT;
const DAY = 24 * HOUR;
const noon = new Date(2027, 1, 1, 12, 0).getTime();
const video = (id: string, threadId: string | null = null): Watch => ({ id, channel: "oceans", url: `https://vimeo.com/${id}`, title: id, by: null, threadId, replies: 0, at: null });
const event = (id: string, from: number, to: number): EventView => ({ id, title: id, text: "", startsAt: new Date(from).toISOString(), endsAt: new Date(to).toISOString(), guest: null, team: null, streamUrl: null, threadId: id });

describe("what has the screen", () => {
  it("gives a live event the screen from half an hour before it starts until it ends", () => {
    const talk = event("talk", noon + HOUR, noon + 2 * HOUR);
    expect(eventNow([talk], noon)).toBeUndefined();
    expect(eventNow([talk], noon + HOUR - SLOT)?.id).toBe("talk");
    expect(eventNow([talk], noon + 2 * HOUR - 1)?.id).toBe("talk");
    expect(eventNow([talk], noon + 2 * HOUR)).toBeUndefined();
  });

  it("keeps the one that started first when two run at once", () => {
    const first = event("first", noon, noon + 2 * HOUR);
    const second = event("second", noon + SLOT, noon + 2 * HOUR);
    expect(eventNow([second, first], noon + HOUR)?.id).toBe("first");
  });

  it("makes a live event something the screen can play", () => {
    expect(watchEvent(event("talk", noon, noon + HOUR))).toMatchObject({ id: "talk", channel: "live", threadId: "talk" });
  });
});

describe("the films", () => {
  const picks = ["1", "2", "3", "4", "5", "6", "7"].map((id) => video(id));

  it("puts what people shared first, then every pick once", () => {
    const row = films([...picks, video("shared", "thread")], noon);
    expect(row[0].id).toBe("shared");
    expect(row.slice(1).map((v) => v.id).sort()).toEqual(picks.map((v) => v.id));
  });

  it("opens on other picks the next day, the same for everybody", () => {
    expect(films(picks, noon)[0].id).toBe(films(picks, noon + HOUR)[0].id);
    expect(films(picks, noon)[0].id).not.toBe(films(picks, noon + DAY)[0].id);
  });
});
