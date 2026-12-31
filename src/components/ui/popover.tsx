"use client";

import * as React from "react";
import * as PopoverPrimitive from "@radix-ui/react-popover";
import { cn } from "@/lib/utils";

const Popover = PopoverPrimitive.Root;
const PopoverTrigger = PopoverPrimitive.Trigger;

const PopoverContent = React.forwardRef<
  React.ElementRef<typeof PopoverPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof PopoverPrimitive.Content>
>(({ className, align = "start", sideOffset = 6, onEscapeKeyDown, children, ...props }, ref) => {
  // A window keeps taps and typing to itself, so whatever pops up from inside one has to be put inside it too.
  const [inside, setInside] = React.useState<HTMLElement | null>(null);
  const closer = React.useRef<HTMLButtonElement>(null);
  const place = React.useCallback((el: HTMLElement | null) => setInside(el?.closest<HTMLElement>('[role="dialog"]') ?? null), []);
  return (
    <>
      <span ref={place} hidden />
      <PopoverPrimitive.Portal container={inside}>
        <PopoverPrimitive.Content
          ref={ref}
          align={align}
          sideOffset={sideOffset}
          collisionPadding={10}
          className={cn("z-50 outline-none", className)}
          onEscapeKeyDown={(e) => {
            // The window hears Escape first and leaves it to this. By then it counts as handled, so close by hand.
            if (e.defaultPrevented) closer.current?.click();
            onEscapeKeyDown?.(e);
          }}
          {...props}
        >
          {children}
          <PopoverPrimitive.Close ref={closer} hidden />
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </>
  );
});
PopoverContent.displayName = PopoverPrimitive.Content.displayName;

export { Popover, PopoverTrigger, PopoverContent };
