import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/shared/utils/cn';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
}

export function Card({ className, children, ...props }: CardProps) {
  return (
    <div
      className={cn(
        'overflow-hidden rounded-2xl border border-ink/10 bg-white shadow-sm transition-shadow',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}
