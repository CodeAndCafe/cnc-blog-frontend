import * as React from 'react';

import { cn } from '@/lib/utils';

const BASE_BUTTON_CLASS =
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0';

const BUTTON_VARIANTS = {
  default: 'bg-primary text-primary-foreground hover:bg-primary/90',
  destructive:
    'bg-destructive text-destructive-foreground hover:bg-destructive/90',
  outline:
    'border border-input bg-background hover:bg-accent hover:text-accent-foreground',
  secondary: 'bg-secondary text-secondary-foreground hover:bg-secondary/80',
  ghost: 'hover:bg-accent hover:text-accent-foreground',
  link: 'text-[var(--ink-accent)] underline-offset-4 hover:underline',
  disabled: 'bg-[#2d4359] text-[#536980] pointer-events-none',
} as const;

const BUTTON_SIZES = {
  default: 'h-10 px-4 py-2',
  sm: 'h-9 rounded-md px-3',
  lg: 'h-11 rounded-md px-8',
  icon: 'h-10 w-10',
  full: 'w-full min-h-11 h-auto px-4 py-2.5 whitespace-normal text-center',
} as const;

export type ButtonVariant = keyof typeof BUTTON_VARIANTS;
export type ButtonSize = keyof typeof BUTTON_SIZES;

export function buttonVariants(options?: {
  variant?: ButtonVariant | null;
  size?: ButtonSize | null;
  className?: string;
}): string {
  const variant = options?.variant ?? 'default';
  const size = options?.size ?? 'default';
  return cn(
    BASE_BUTTON_CLASS,
    BUTTON_VARIANTS[variant],
    BUTTON_SIZES[size],
    options?.className,
  );
}

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant | null;
  size?: ButtonSize | null;
  asChild?: boolean;
}

function mergeRefs<T>(
  a: React.Ref<T> | undefined,
  b: React.Ref<T> | undefined,
): React.RefCallback<T> {
  return (node: T | null) => {
    if (typeof a === 'function') a(node);
    else if (a && 'current' in a)
      (a as React.MutableRefObject<T | null>).current = node;
    if (typeof b === 'function') b(node);
    else if (b && 'current' in b)
      (b as React.MutableRefObject<T | null>).current = node;
  };
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, children, ...props }, ref) => {
    const mergedClass = buttonVariants({ variant, size, className });
    if (asChild && React.isValidElement(children)) {
      const child = children as React.ReactElement<Record<string, unknown>> & {
        ref?: React.Ref<unknown>;
      };
      const childClassName =
        typeof child.props.className === 'string' ? child.props.className : '';
      return React.cloneElement(child, {
        ...props,
        ...child.props,
        className: cn(mergedClass, childClassName),
        ref: mergeRefs(
          ref as React.Ref<unknown>,
          child.ref as React.Ref<unknown>,
        ),
      });
    }
    return (
      <button className={mergedClass} ref={ref} {...props}>
        {children}
      </button>
    );
  },
);
Button.displayName = 'Button';

export { Button };
