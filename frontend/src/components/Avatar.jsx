import { useEffect, useState } from 'react';
import { assetUrl } from '../services/api.js';

export default function Avatar({ src, name = 'Member', className = '' }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  const initials = String(name || 'Member').trim().slice(0, 2).toUpperCase();

  return (
    <span className={`avatar ${className}`} aria-label={`${name} profile photo`}>
      {src && !failed
        ? <img src={assetUrl(src)} alt="" onError={() => setFailed(true)} />
        : initials}
    </span>
  );
}
