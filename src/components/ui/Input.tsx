import * as React from 'react';
import { cn } from '@/lib/utils';

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  unitSuffix?: string;
  error?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, unitSuffix, error, id, ...props }, ref) => {
    const generatedId = React.useId();
    const inputId = id ?? generatedId;

    return (
      <div className="flex flex-col gap-1.5">
        {label ? (
          <label
            htmlFor={inputId}
            className="text-xs font-medium text-slate-700"
          >
            {label}
          </label>
        ) : null}
        <div className="relative flex items-center">
          <input
            ref={ref}
            id={inputId}
            className={cn(
              'h-9 w-full rounded-md border bg-white px-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 disabled:bg-slate-50 disabled:text-slate-500',
              error
                ? 'border-red-400 focus:border-red-600 focus:ring-red-500/20'
                : 'border-slate-300',
              unitSuffix ? 'pr-9' : '',
              props.type === 'number' ? 'font-mono tabular-nums' : '',
              className
            )}
            {...props}
          />
          {unitSuffix ? (
            <span className="pointer-events-none absolute right-2.5 text-xs font-mono text-slate-500">
              {unitSuffix}
            </span>
          ) : null}
        </div>
        {error ? <p className="text-xs text-red-600">{error}</p> : null}
      </div>
    );
  }
);

Input.displayName = 'Input';
