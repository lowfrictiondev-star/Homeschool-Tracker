import { useEffect, useState } from 'react';
import { getAvatarUrl } from '@/lib/db';

interface AvatarProps {
  storagePath: string | null;
  name: string;
  size?: number;
  className?: string;
}

const AVATAR_COLORS = [
  'bg-sage-200 text-sage-800',
  'bg-amber-100 text-amber-800',
  'bg-sky-100 text-sky-800',
  'bg-rose-100 text-rose-800',
  'bg-violet-100 text-violet-800',
  'bg-teal-100 text-teal-800',
];

export function Avatar({ storagePath, name, size = 40, className = '' }: AvatarProps) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    if (storagePath) {
      getAvatarUrl(storagePath)
        .then((u) => mounted && setUrl(u))
        .catch(() => {});
    } else {
      setUrl(null);
    }
    return () => {
      mounted = false;
    };
  }, [storagePath]);

  const initials = name
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
  const colorIdx = name.length % AVATAR_COLORS.length;

  if (url) {
    return (
      <img
        src={url}
        alt={name}
        width={size}
        height={size}
        className={`shrink-0 rounded-full object-cover ${className}`}
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <div
      className={`flex shrink-0 items-center justify-center rounded-full font-semibold ${AVATAR_COLORS[colorIdx]} ${className}`}
      style={{ width: size, height: size, fontSize: size * 0.38 }}
      role="img"
      aria-label={name}
    >
      {initials || '?'}
    </div>
  );
}
