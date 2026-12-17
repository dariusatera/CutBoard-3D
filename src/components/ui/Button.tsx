import * as React from 'react';
import { cn } from '@/lib/utils';

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md';
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'secondary', size = 'md', type = 'button', ...props }, ref) => {
    const variantStyles: Record<NonNullable<ButtonProps['variant']>, string> = {
      primary:
        'bg-blue-700 text-white border border-blue-700 hover:bg-blue-800 active:bg-blue-900 shadow-xs',
      secondary:
        'bg-white text-slate-800 border border-slate-300 hover:bg-slate-50 active:bg-slate-100',
      ghost:
        'bg-transparent text-slate-600 border border-transparent hover:bg-slate-100 hover:text-slate-900',
      danger:
        'bg-white text-red-700 border border-red-200 hover:bg-red-50 active:bg-red-100',
    };

    const sizeStyles: Record<NonNullable<ButtonProps['size']>, string> = {
      sm: 'h-9 px-3 text-xs font-medium rounded-md',
      md: 'h-10 px-4 text-sm font-medium rounded-md',
    };

    return (
      <button
        ref={ref}
        type={type}
        className={cn(
          'inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer disabled:opacity-50 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-1',
          variantStyles[variant],
          sizeStyles[size],
          className
        )}
        {...props}
      />
    );
  }
);

Button.displayName = 'Button';
