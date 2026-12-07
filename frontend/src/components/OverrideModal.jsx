import { useState } from 'react';
import { ShieldAlert, X } from 'lucide-react';

export default function OverrideModal({
  isOpen,
  title,
  description,
  showWaiveDelay = false,
  onClose,
  onConfirm,
}) {
  const [justification, setJustification] = useState('');
  const [waiveDelay, setWaiveDelay] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!justification.trim()) return;
    onConfirm({ justification: justification.trim(), waiveDelay });
    setJustification('');
    setWaiveDelay(false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 text-amber-400 font-semibold text-sm">
            <ShieldAlert className="w-4 h-4" />
            {title || 'Tier 4+ Manual Override'}
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {description && <p className="text-xs text-slate-300">{description}</p>}

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Mandatory Audit Justification *
            </label>
            <textarea
              required
              rows={3}
              value={justification}
              onChange={(e) => setJustification(e.target.value)}
              placeholder="Enter engineering or safety justification..."
              className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-amber-500"
            />
          </div>

          {showWaiveDelay && (
            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={waiveDelay}
                onChange={(e) => setWaiveDelay(e.target.checked)}
                className="rounded border-slate-700 bg-slate-950"
              />
              Waive delay attribution (stamp WAIVED_BY_LEAD)
            </label>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!justification.trim()}
              className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              Confirm Override
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
