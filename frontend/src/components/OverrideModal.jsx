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
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 bg-amber-50 flex items-center justify-between">
          <div className="flex items-center gap-2 text-amber-800 font-semibold text-sm">
            <ShieldAlert className="w-4 h-4 text-amber-600" />
            {title || 'Manual Authority Override'}
          </div>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-800 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {description && <p className="text-xs text-slate-600">{description}</p>}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Mandatory Audit Justification *
            </label>
            <textarea
              required
              rows={3}
              value={justification}
              onChange={(e) => setJustification(e.target.value)}
              placeholder="Enter engineering or safety justification..."
              className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-blue-600"
            />
          </div>

          {showWaiveDelay && (
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={waiveDelay}
                onChange={(e) => setWaiveDelay(e.target.checked)}
                className="rounded border-slate-300 text-blue-600"
              />
              Waive delay attribution (stamp WAIVED_BY_LEAD)
            </label>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-medium text-slate-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!justification.trim()}
              className="px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              Confirm Override
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
