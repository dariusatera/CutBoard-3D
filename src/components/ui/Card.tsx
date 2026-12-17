import * as React from 'react';
import { cn } from '@/lib/utils';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  padding?: 'none' | 'sm' | 'md';
}

export function Card({
  className,
  padding = 'md',
  children,
  ...props
}: CardProps) {
  const paddingClass =
    padding === 'none' ? '' : padding === 'sm' ? 'p-4' : 'p-5';

  return (
    <section
      className={cn(
        'bg-white border border-slate-200 rounded-lg',
        paddingClass,
        className
      )}
      {...props}
    >
      {children}
    </section>
  );
}
