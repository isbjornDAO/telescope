"use client";

import type { KeyboardEvent, ReactNode } from "react";
import { X } from "lucide-react";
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
