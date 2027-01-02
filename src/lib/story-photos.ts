import data from "./story-photos.json";

/** A real photo under a free licence. Its credit is always one tap away, and written out on the story's own page. */
export interface StoryPhotoOf {
  src: string;
  /** What is really in the picture, and where. */
  what: string;
  by: string;
  licence: string;
  licenceUrl?: string;
  /** The year, when the photographer gave one. */
  taken?: string;
  /** Its own page, where the licence is. */
  page: string;
  /** The part that must stay in view when it is cropped. */
  focus: string;
}

const PHOTOS = data as unknown as Record<string, StoryPhotoOf>;
export const photoOf = (id: string): StoryPhotoOf | undefined => PHOTOS[id];
