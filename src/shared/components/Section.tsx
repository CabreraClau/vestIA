import type { ReactNode } from 'react';
import { cn } from '@/shared/utils/cn';

interface SectionProps {
  id?: string;
  className?: string;
  containerClassName?: string;
  children: ReactNode;
  as?: 'section' | 'header' | 'footer' | 'div';
}

export function Section({
  id,
  className,
  containerClassName,
  children,
  as: Tag = 'section',
}: SectionProps) {
  return (
    <Tag id={id} className={cn('px-5 py-16 sm:px-8 sm:py-20', className)}>
      <div className={cn('mx-auto w-full max-w-6xl', containerClassName)}>{children}</div>
    </Tag>
  );
}
