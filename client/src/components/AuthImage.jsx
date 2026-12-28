import { useEffect, useState } from 'react';
import { apiBlob } from '../api/client.js';

// A photo. The ones that came with the studio's samples (/samples/...) are plain pictures. An uploaded
// preview (/api/...) is private and needs the sign-in token, which an <img src> cannot send, so it is
// fetched with the token and shown from the browser's memory.
export default function AuthImage({ src, alt }) {
  const isPrivate = src.startsWith('/api/');
  const [shown, setShown] = useState(isPrivate ? null : src);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!isPrivate) {
      setShown(src);
      return undefined;
    }
    let live = true;
    let url = null;
    setShown(null);
    setFailed(false);
    apiBlob(src)
      .then((blob) => {
        if (!live) return;
        url = URL.createObjectURL(blob);
        setShown(url);
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [src, isPrivate]);

  if (failed) return <span className="note">Không mở được ảnh này.</span>;
  if (!shown)
    return (
      <span className="note" role="status">
        Đang tải ảnh…
      </span>
    );
  return <img src={shown} alt={alt} loading="lazy" />;
}
