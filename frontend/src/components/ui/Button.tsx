import React from 'react';
import { cn } from '../../utils/cn';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: 'default' | 'destructive' | 'outline' | 'secondary' | 'ghost' | 'link';
    size?: 'default' | 'sm' | 'lg' | 'icon';
}

/**
 * Stitch button system: all interactions are pill-shaped (rounded-full),
 * primary fills use the electric violet #774dff with a violet ambient glow.
 */
const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
    ({ className, variant = 'default', size = 'default', ...props }, ref) => {
        return (
            <button
                ref={ref}
                className={cn(
                    'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-display text-label-md font-semibold tracking-wide transition-all duration-300',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-strong/70 focus-visible:ring-offset-2 focus-visible:ring-offset-surface',
                    'disabled:pointer-events-none disabled:opacity-60',
                    {
                        'bg-brand-strong text-on-brand-container shadow-glow hover:bg-brand-bright hover:shadow-glow-lg hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98]':
                            variant === 'default',
                        'bg-error-container text-on-error-container shadow-card hover:brightness-110 active:scale-[0.98]':
                            variant === 'destructive',
                        'border border-white/10 bg-surface-container-low text-on-surface shadow-card hover:border-brand-strong/40 hover:bg-surface-container-high active:scale-[0.98]':
                            variant === 'outline',
                        'bg-surface-container-high text-on-surface shadow-card hover:bg-surface-bright active:scale-[0.98]':
                            variant === 'secondary',
                        'text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface':
                            variant === 'ghost',
                        'text-brand underline-offset-4 hover:text-brand-fixed hover:underline':
                            variant === 'link',
                        'h-10 px-5': size === 'default',
                        'h-8 gap-1.5 px-3.5 text-label-sm': size === 'sm',
                        'h-12 px-8 text-title-sm': size === 'lg',
                        'h-10 w-10 px-0': size === 'icon',
                    },
                    className
                )}
                {...props}
            />
        );
    }
);
Button.displayName = 'Button';

export { Button };
