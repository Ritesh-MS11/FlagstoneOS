import { useEffect } from 'react';
import { AlertOctagon, CheckCircle2, X } from 'lucide-react';

export default function ToastBanner({ toast, onDismiss }) {
  useEffect(() => {
    if (!toast || toast.type === 'error') return;
    const timer = setTimeout(onDismiss, 5000);
    return () => clearTimeout(timer);
  }, [toast, onDismiss]);

  if (!toast) return null;

  const isError = toast.type === 'error';
  return (
    <div className="fixed bottom-5 right-5 z-50 max-w-md w-full">
      <div
        className={`rounded-xl border px-4 py-3 shadow-2xl flex items-start gap-3 ${
          isError
            ? 'bg-rose-950/95 border-rose-500/60 text-rose-100'
            : 'bg-emerald-950/95 border-emerald-500/60 text-emerald-100'
        }`}
      >
        {isError ? (
          <AlertOctagon className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
        ) : (
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
        )}
        <div className="flex-1 text-xs">
          <div className="font-semibold text-sm">{toast.title}</div>
          <div className="mt-0.5 opacity-90">{toast.message}</div>
        </div>
        <button
          onClick={onDismiss}
          className="text-slate-400 hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
