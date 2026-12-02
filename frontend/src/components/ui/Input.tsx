import React from 'react';
import { cn } from '../../utils/cn';

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

/**
 * Stitch input field: inset dark well, hairline border, violet focus bloom.
 * Radius defaults to the pill shape used by the auth forms; profile fields
 * override it with `rounded-2xl`.
 */
const Input = React.forwardRef<HTMLInputElement, InputProps>(
    ({ className, type, ...props }, ref) => {
        return (
            <input
                type={type}
                className={cn(
                    'flex h-11 w-full rounded-full border border-white/5 bg-surface-container-high/60 px-4 py-2 font-sans text-body-md text-on-surface shadow-inset transition-all duration-200',
                    'placeholder:text-outline/60',
                    'focus:bg-surface-container-high focus:outline-none focus:ring-2 focus:ring-brand-strong/60',
                    'file:border-0 file:bg-transparent file:text-sm file:font-medium',
                    'disabled:cursor-not-allowed disabled:opacity-60 read-only:cursor-not-allowed',
                    className
                )}
                ref={ref}
                {...props}
            />
        );
    }
);
Input.displayName = 'Input';

export { Input };
