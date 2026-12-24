import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  maxWidth?: string;
}

export function Sheet({ open, onClose, title, children, maxWidth = 'max-w-lg' }: SheetProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 no-print" role="dialog" aria-modal="true" aria-label={title}>
      <div
        className="absolute inset-0 bg-charcoal/40 transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className={`absolute inset-x-0 bottom-0 sm:inset-0 sm:m-auto flex flex-col ${maxWidth} sm:h-fit max-h-[92vh] rounded-t-3xl sm:rounded-3xl bg-surface shadow-sheet sm:shadow-raised animate-in`}
      >
        <div className="flex items-center justify-between border-b border-warmgray-100 px-5 py-4">
          <h2 className="text-base font-semibold text-charcoal">{title}</h2>
          <button
            onClick={onClose}
            className="rounded-lg p-2 text-warmgray-500 hover:bg-warmgray-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sage-700"
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  );
}
