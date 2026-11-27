import { useEffect } from 'react';
import { AlertTriangle, Download, Plus, X } from 'lucide-react';

interface NewAuditModalProps {
  isOpen: boolean;
  currentCompanyName: string;
  onClose: () => void;
  onStartNew: () => void;
  onBackupAndStartNew: () => void;
}

export function NewAuditModal({
  isOpen,
  currentCompanyName,
  onClose,
  onStartNew,
  onBackupAndStartNew,
}: NewAuditModalProps) {
  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  const displayName = currentCompanyName.trim() || 'your current audit';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-audit-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h2
            id="new-audit-modal-title"
            className="text-base font-semibold text-slate-900"
          >
            Start a New Audit Report?
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3.5 px-5 py-4">
          <p className="text-sm leading-relaxed text-slate-600">
            This will open a new blank audit workbook. Currently open:{' '}
            <strong className="font-semibold text-slate-900">
              {displayName}
            </strong>
            .
          </p>

          <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div>
              <p className="font-semibold">Browser drafts are temporary</p>
              <p className="mt-0.5 text-amber-800">
                Your current report remains auto-saved in browser Drafts, but{' '}
                <strong>
                  drafts are deleted if browser history or site data is cleared
                </strong>
                . Before creating a new audit, it is recommended to save a draft
                backup file to your computer below (you can import it later via{' '}
                <strong>Drafts → Load Draft File</strong>).
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50 px-5 py-3.5">
          <button
            type="button"
            onClick={onStartNew}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-100"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Start New</span>
          </button>

          <button
            type="button"
            onClick={onBackupAndStartNew}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A5F] px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#162d4a]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Save Backup &amp; Start New</span>
          </button>
        </div>
      </div>
    </div>
  );
}
