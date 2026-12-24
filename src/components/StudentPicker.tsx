import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Users } from 'lucide-react';
import { Avatar } from '@/components/Avatar';
import type { Student } from '@/lib/types';

interface StudentPickerProps {
  students: Student[];
  value: string | null; // student id or 'family'
  onChange: (id: string) => void;
  allowFamily?: boolean;
}

export function StudentPicker({ students, value, onChange, allowFamily = true }: StudentPickerProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const selected = students.find((s) => s.id === value);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        className="btn-secondary w-full justify-between sm:w-auto"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className="flex items-center gap-2">
          {selected ? (
            <Avatar storagePath={selected.avatar_url} name={selected.first_name} size={22} />
          ) : (
            <Users size={16} />
          )}
          <span>{selected ? selected.first_name : 'Whole family'}</span>
        </span>
        <ChevronDown size={16} className="text-warmgray-400" />
      </button>
      {open && (
        <div
          className="absolute z-30 mt-2 w-full min-w-56 overflow-hidden rounded-xl border border-warmgray-100 bg-surface py-1 shadow-raised sm:w-64"
          role="listbox"
        >
          {allowFamily && (
            <PickerOption
              label="Whole family"
              icon={<Users size={16} className="text-warmgray-500" />}
              selected={value === 'family' || !value}
              onSelect={() => {
                onChange('family');
                setOpen(false);
              }}
            />
          )}
          {students.map((s) => (
            <PickerOption
              key={s.id}
              label={s.first_name}
              icon={<Avatar storagePath={s.avatar_url} name={s.first_name} size={20} />}
              selected={value === s.id}
              onSelect={() => {
                onChange(s.id);
                setOpen(false);
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function PickerOption({
  label,
  icon,
  selected,
  onSelect,
}: {
  label: string;
  icon: React.ReactNode;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      role="option"
      aria-selected={selected}
      onClick={onSelect}
      className={`flex w-full items-center justify-between gap-2 px-4 py-2.5 text-left text-sm transition-colors hover:bg-warmgray-50 ${
        selected ? 'bg-sage-50 font-medium text-sage-800' : 'text-charcoal'
      }`}
    >
      <span className="flex items-center gap-2.5">
        {icon}
        {label}
      </span>
      {selected && <Check size={16} className="text-sage-700" />}
    </button>
  );
}
