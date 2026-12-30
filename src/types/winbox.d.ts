declare module "winbox/src/js/winbox.js" {
  interface Options {
    title?: string;
    mount?: HTMLElement;
    class?: string[];
    index?: number;
    width?: number;
    height?: number;
    x?: number;
    y?: number;
    /** Return true to keep the window open. */
    onclose?: (force?: boolean) => boolean;
  }
  export default class WinBox {
    constructor(options: Options);
    focus(): this;
    close(force?: boolean): boolean;
  }
}
