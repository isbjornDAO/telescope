import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/**
 * Every button on the site. The colours and sizes live in look.css, so a change there changes all of them.
 * A link that looks like a button uses `buttonVariants()`.
 */
const buttonVariants = cva("button", {
  variants: {
    variant: {
      /** The one main thing to do here. */
      sun: "sun-button",
      plain: "plain-button",
      /** On the sky. */
      sky: "sky-button",
      /** Small tools beside something else. */
      quiet: "tool",
      link: "more-link",
      danger: "danger-button",
      // The kit's own names, so its other parts keep working.
      default: "sun-button",
      outline: "plain-button",
      secondary: "plain-button",
      ghost: "tool",
      destructive: "danger-button",
    },
    size: { default: "", sm: "button-small", lg: "button-large", icon: "button-icon" },
  },
  defaultVariants: { variant: "sun", size: "default" },
});

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, asChild = false, ...props }, ref) => {
  const Comp = asChild ? Slot : "button";
  return <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />;
});
Button.displayName = "Button";

export { Button, buttonVariants };
