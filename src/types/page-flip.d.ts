declare module "page-flip" {
  interface Settings {
    width: number;
    height: number;
    usePortrait?: boolean;
    showCover?: boolean;
    maxShadowOpacity?: number;
    flippingTime?: number;
    mobileScrollSupport?: boolean;
    clickEventForward?: boolean;
  }
  export class PageFlip {
    constructor(element: HTMLElement, settings: Settings);
    loadFromHTML(pages: HTMLElement[]): void;
    on(event: "flip", listener: (e: { data: number }) => void): this;
    flipNext(): void;
    flipPrev(): void;
    destroy(): void;
  }
}
