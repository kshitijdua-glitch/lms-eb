import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

/**
 * Soft status pills: tinted background, readable dark text, hairline border.
 * One look for every pill in the product.
 */
const tones = {
  brand: "border-primary/20 bg-primary/10 text-primary",
  neutral: "border-slate-200 bg-slate-100 text-slate-700",
  success: "border-emerald-200 bg-emerald-50 text-emerald-700",
  warning: "border-amber-200 bg-amber-50 text-amber-800",
  danger: "border-rose-200 bg-rose-50 text-rose-700",
  info: "border-sky-200 bg-sky-50 text-sky-700",
} as const;

const badgeVariants = cva(
  "inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium leading-5 transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
  {
    variants: {
      variant: {
        default: tones.brand,
        secondary: tones.neutral,
        destructive: tones.danger,
        outline: "border-border bg-card text-foreground/80",
        success: tones.success,
        warning: tones.warning,
        info: tones.info,
        soft: tones.brand,
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

/** Status words mapped to a tone so the same status looks the same on every screen. */
const toneRules: [RegExp, keyof typeof tones][] = [
  [/^(inactive|unallocated|closed lost|closed|cold|not sent|system|draft)$/, "neutral"],
  [/^(active|approved|disbursed|allocated|completed|received|eligible|verified|connected|done|on track|logged in)$/, "success"],
  [/^(declined|rejected|overdue|missed|hot|ineligible|failed|escalated|expired|sla breach|manager review|not logged in)$/, "danger"],
  [/^(warm|partial|partially allocated|awaiting allocation|pending|under review|due today|today|due now|sent|at risk|in progress)$/, "warning"],
  [/^(new|submitted|stb submitted|contacted|interested|bank selected|upcoming|scheduled)$/, "info"],
];

function inferTone(text: string): string | null {
  const key = text.trim().toLowerCase().replace(/_/g, " ");
  for (const [re, tone] of toneRules) if (re.test(key)) return tones[tone];
  return null;
}

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, children, ...props }: BadgeProps) {
  let content = children;
  let toneClass: string | null = null;
  if (typeof children === "string") {
    const text = children.replace(/_/g, " ");
    // Raw lowercase values ("active", "hot") are shown capitalised.
    content = text === text.toLowerCase() ? text.charAt(0).toUpperCase() + text.slice(1) : text;
    if (variant !== "outline") toneClass = inferTone(text);
  }
  return (
    <span className={cn(badgeVariants({ variant }), toneClass, className)} {...props}>
      {content}
    </span>
  );
}

export { Badge, badgeVariants };
