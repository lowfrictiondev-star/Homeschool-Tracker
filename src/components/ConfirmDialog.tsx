import { AlertTriangle } from 'lucide-react';
import { Sheet } from '@/components/Sheet';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  destructive?: boolean;
  busy?: boolean;
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  onConfirm,
  onCancel,
  destructive = true,
  busy = false,
}: ConfirmDialogProps) {
  return (
    <Sheet open={open} onClose={onCancel} title={title} maxWidth="max-w-sm">
      <div className="flex flex-col gap-5">
        <div className="flex items-start gap-3">
          <div
            className={`mt-0.5 rounded-full p-2 ${
              destructive ? 'bg-red-50 text-danger' : 'bg-sage-50 text-sage-700'
            }`}
          >
            <AlertTriangle size={20} />
          </div>
          <p className="text-sm leading-relaxed text-warmgray-600">{message}</p>
        </div>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button className="btn-secondary" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button className={destructive ? 'btn-danger' : 'btn-primary'} onClick={onConfirm} disabled={busy}>
            {busy ? 'Working…' : confirmLabel}
          </button>
        </div>
      </div>
    </Sheet>
  );
}
