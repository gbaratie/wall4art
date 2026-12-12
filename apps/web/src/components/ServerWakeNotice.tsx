import { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { apiPath } from '@/lib/api';

/** Au-delà de ce délai, on suppose que l'API (Render gratuit) sort de veille. */
const SLOW_AFTER_MS = 2500;
/** Une sortie de veille prend jusqu'à une minute environ. */
const GIVE_UP_AFTER_MS = 90 * 1000;
const RETRY_EVERY_MS = 5000;

type Status = 'ok' | 'waking' | 'down';

/**
 * Affiche « serveur en cours de démarrage » quand l'API tarde à répondre,
 * au lieu de laisser croire que le site est cassé.
 */
export function ServerWakeNotice() {
  const [status, setStatus] = useState<Status>('ok');
  const attempt = useRef(0);

  const wake = useCallback(async () => {
    const current = ++attempt.current;
    const startedAt = Date.now();
    const slowTimer = setTimeout(() => {
      if (attempt.current === current) setStatus('waking');
    }, SLOW_AFTER_MS);

    while (attempt.current === current) {
      try {
        const res = await fetch(apiPath('/health'), { cache: 'no-store' });
        if (res.ok) {
          clearTimeout(slowTimer);
          setStatus('ok');
          return;
        }
      } catch {
        // Pas encore prêt : on réessaie.
      }
      if (Date.now() - startedAt > GIVE_UP_AFTER_MS) {
        clearTimeout(slowTimer);
        setStatus('down');
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, RETRY_EVERY_MS));
    }
    clearTimeout(slowTimer);
  }, []);

  useEffect(() => {
    void wake();
    return () => {
      attempt.current += 1;
    };
  }, [wake]);

  if (status === 'ok') return null;

  return (
    <div className="fixed inset-x-0 bottom-4 z-50 flex justify-center px-4">
      {status === 'waking' ? (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-3 text-sm text-white shadow-lg"
        >
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          Le serveur démarre, cela peut prendre jusqu’à une minute…
        </div>
      ) : (
        <div
          role="alert"
          className="flex items-center gap-3 rounded-lg bg-red-600 px-4 py-3 text-sm text-white shadow-lg"
        >
          Le serveur ne répond pas.
          <button
            type="button"
            onClick={() => void wake()}
            className="rounded-md bg-white/20 px-2 py-1 font-medium hover:bg-white/30"
          >
            Réessayer
          </button>
        </div>
      )}
    </div>
  );
}
