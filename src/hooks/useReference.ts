import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReferenceImage } from '../types';

export type ReferenceState = ReferenceImage & {
  url: string;   // object URL — created once, revoked on remove/replace
};

export function useReference() {
  const [reference, setReference] = useState<ReferenceState | null>(null);
  const urlRef = useRef<string | null>(null);

  const addReference = useCallback(async (file: File) => {
    // Revoke old URL first.
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);

    const bitmap = await createImageBitmap(file);
    const aspect = bitmap.width / bitmap.height;
    const w = Math.min(360, window.innerWidth * 0.35);
    const h = w / aspect;

    const url = URL.createObjectURL(file);
    urlRef.current = url;

    setReference({
      id: crypto.randomUUID(),
      url,
      x: window.innerWidth - w - 40,
      y: 60,
      width: w,
      height: h,
      opacity: 1,
    });
  }, []);

  const updateReference = useCallback((patch: Partial<ReferenceState>) => {
    setReference((prev) => (prev ? { ...prev, ...patch } : prev));
  }, []);

  const removeReference = useCallback(() => {
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current);
      urlRef.current = null;
    }
    setReference(null);
  }, []);

  // Beforeunload prompt while a reference is active
  useEffect(() => {
    if (!reference) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
      return '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [reference]);

  return { reference, addReference, updateReference, removeReference };
}