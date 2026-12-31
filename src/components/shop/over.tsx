"use client";

import type { KeyboardEvent, ReactNode } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog";

interface Props {
  title: string;
  className: string;
  /** Small buttons between the title and the way out. */
  tools?: ReactNode;
  onKeyDown?: (e: KeyboardEvent) => void;
  onClose: () => void;
  /** Once it is gone: put the keyboard back where it came from. */
  onClosed: () => void;
  children: ReactNode;
}

/** A window over the shop. Its name and the way out stay at the top while the rest scrolls. */
export function Over({ title, className, tools, onKeyDown, onClose, onClosed, children }: Props) {
  return (
    <Dialog open onOpenChange={(on) => !on && onClose()}>
      <DialogContent
        className={`happening shop-over ${className}`}
        aria-describedby={undefined}
        onKeyDown={onKeyDown}
        // The window itself is read out first, so no button lights up before anybody touched it.
        onOpenAutoFocus={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).focus(); }}
        onCloseAutoFocus={(e) => { e.preventDefault(); onClosed(); }}
      >
        <header>
          <DialogTitle aria-live="polite">{title}</DialogTitle>
          {tools}
          <DialogClose asChild><Button type="button" variant="quiet" size="icon" aria-label="Close"><X aria-hidden="true" /></Button></DialogClose>
        </header>
        {children}
      </DialogContent>
    </Dialog>
  );
}

/** The arrows of a window, on screen and on the keyboard: to the one before and the one after. */
export const walkTo = <T,>(before: T, after: T, onWalk: (to: T) => void) => ({
  tools: (
    <>
      <Button type="button" variant="quiet" size="icon" aria-label="Previous one" onClick={() => onWalk(before)}><ChevronLeft aria-hidden="true" /></Button>
      <Button type="button" variant="quiet" size="icon" aria-label="Next one" onClick={() => onWalk(after)}><ChevronRight aria-hidden="true" /></Button>
    </>
  ),
  onKeyDown: (e: KeyboardEvent) => {
    if (!["ArrowLeft", "ArrowRight"].includes(e.key) || e.altKey || e.ctrlKey || e.metaKey || (e.target as HTMLElement).closest("input, select, textarea, [role='combobox'], [role='listbox']")) return;
    e.preventDefault();
    onWalk(e.key === "ArrowLeft" ? before : after);
  },
});
