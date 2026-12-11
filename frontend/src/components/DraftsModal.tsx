import { type ChangeEvent, useEffect, useMemo, useRef, useState } from 'react';
import { Download, GitMerge, Trash2, Upload, X } from 'lucide-react';
import type { AuditDraftSummary } from '../types/audit';
import { SearchInput } from './SearchInput';

interface DraftsModalProps {
  isOpen: boolean;
  activeDraftId: string;
  drafts: readonly AuditDraftSummary[];
  onClose: () => void;
  onSelectDraft: (id: string) => void;
  onDeleteDraft: (id: string) => void;
  onExportJson: () => void;
  onImportJson: (file: File) => Promise<void>;
  onPrepareMerge: (file: File) => Promise<void>;
}

export function DraftsModal({
  isOpen,
  activeDraftId,
  drafts,
  onClose,
  onSelectDraft,
  onDeleteDraft,
  onExportJson,
  onImportJson,
  onPrepareMerge,
}: DraftsModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mergeFileInputRef = useRef<HTMLInputElement | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (!isOpen) {
      setSearchQuery('');
      setImportError(null);
    }
  }, [isOpen]);

  const filteredDrafts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) {
      return drafts;
    }
    return drafts.filter((draft) => {
      const haystack = [
        draft.companyName,
        draft.cuProjectNumber,
        draft.auditType,
        ...draft.schemes.map((s) => `ISO ${s}`),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [drafts, searchQuery]);

  if (!isOpen) {
    return null;
  }

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) {
      return;
    }
    setImportError(null);
    try {
      await onImportJson(file);
      onClose();
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : 'Unable to import draft file.',
      );
    }
  };

  const handleMergeFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) {
      return;
    }
    setImportError(null);
    try {
      await onPrepareMerge(file);
      onClose();
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : 'Unable to read draft file for merge.',
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drafts-modal-title"
    >
      <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h2 id="drafts-modal-title" className="text-base font-semibold text-slate-900">
              Saved Drafts &amp; File Backup
            </h2>
            <p className="text-xs text-slate-500">
              Drafts auto-save locally in your browser. Save a draft file to your
              computer to back up or transfer drafts.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close drafts dialog"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onExportJson}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5 text-slate-500" />
              <span>Save Current Draft File</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <Upload className="h-3.5 w-3.5 text-slate-500" />
              <span>Load Draft File</span>
            </button>

            <button
              type="button"
              onClick={() => mergeFileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#1E3A5F]/30 bg-[#1E3A5F]/5 px-3 py-2 text-xs font-semibold text-[#1E3A5F] transition hover:bg-[#1E3A5F]/10"
            >
              <GitMerge className="h-3.5 w-3.5" />
              <span>Merge Draft File</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="hidden"
            />
            <input
              ref={mergeFileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleMergeFileChange}
              className="hidden"
            />
          </div>

          {importError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {importError}
            </div>
          )}

          {drafts.length > 1 && (
            <SearchInput
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="Search by company, project number, audit type, or scheme..."
              ariaLabel="Search saved drafts"
            />
          )}

          <div className="max-h-72 space-y-2 overflow-y-auto">
            {drafts.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-sm text-slate-500">
                No locally saved drafts yet.
              </p>
            ) : filteredDrafts.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-sm text-slate-500">
                No drafts matching &ldquo;{searchQuery.trim()}&rdquo;.
              </p>
            ) : (
              filteredDrafts.map((draft) => {
                const isCurrent = draft.id === activeDraftId;
                return (
                  <div
                    key={draft.id}
                    className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 ${
                      isCurrent
                        ? 'border-[#1E3A5F] bg-[#1E3A5F]/5'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-semibold text-slate-900">
                          {draft.companyName}
                        </span>
                        {isCurrent && (
                          <span className="rounded-full bg-[#1E3A5F] px-2 py-0.5 text-[0.625rem] font-semibold text-white">
                            Active
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500">
                        {[
                          draft.cuProjectNumber || 'No Project #',
                          draft.auditType || 'Type not set',
                          draft.schemes.length > 0
                            ? draft.schemes.map((s) => `ISO ${s}`).join(', ')
                            : 'No scheme',
                        ].join(' · ')}
                      </div>
                      <div className="mt-0.5 text-[0.6875rem] text-slate-400">
                        Updated {new Date(draft.updatedAt).toLocaleString()}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {!isCurrent && (
                        <button
                          type="button"
                          onClick={() => {
                            onSelectDraft(draft.id);
                            onClose();
                          }}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                        >
                          Open
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onDeleteDraft(draft.id)}
                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                        aria-label={`Delete draft ${draft.companyName}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
