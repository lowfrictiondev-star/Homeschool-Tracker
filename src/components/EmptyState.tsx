import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  message: string;
  action?: ReactNode;
}

export function EmptyState({ icon: Icon, title, message, action }: EmptyStateProps) {
  return (
    <div className="card flex flex-col items-center gap-3 px-6 py-10 text-center">
      <div className="rounded-full bg-sage-50 p-3.5 text-sage-600">
        <Icon size={26} strokeWidth={1.75} />
      </div>
      <h3 className="text-base font-semibold text-charcoal">{title}</h3>
      <p className="max-w-xs text-sm leading-relaxed text-warmgray-500">{message}</p>
      {action}
    </div>
  );
}
