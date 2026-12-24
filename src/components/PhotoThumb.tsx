import { useEffect, useState } from 'react';
import { getPhotoUrl } from '@/lib/db';

interface PhotoThumbProps {
  storagePath: string;
  alt?: string;
  className?: string;
}

export function PhotoThumb({ storagePath, alt = 'Photo', className = '' }: PhotoThumbProps) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let mounted = true;
    setFailed(false);
    getPhotoUrl(storagePath)
      .then((u) => mounted && setUrl(u))
      .catch(() => mounted && setFailed(true));
    return () => {
      mounted = false;
    };
  }, [storagePath]);

  if (failed) {
    return (
      <div className={`flex items-center justify-center bg-warmgray-50 text-xs text-warmgray-400 ${className}`}>
        Photo unavailable
      </div>
    );
  }
  if (!url) {
    return <div className={`animate-pulse bg-warmgray-100 ${className}`} />;
  }
  return <img src={url} alt={alt} loading="lazy" className={`object-cover ${className}`} />;
}
