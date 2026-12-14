import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  GitMerge,
  Info,
  X,
} from 'lucide-react';
import type {
  DraftMergePreview,
  MergeConflictResolution,
  MergeOptions,
} from '../domain/draftMerge';
import type { ClauseEvaluation } from '../types/audit';

interface MergeDraftModalProps {
  fileName: string;
  preview: DraftMergePreview;
  onCancel: () => void;
  onConfirmMerge: (options: MergeOptions) => void;
}

function formatEvaluationSummary(evaluation: ClauseEvaluation): string {
  const statusPart = evaluation.status ?? 'No status';
  const isNc =
    evaluation.status === 'Minor NC' || evaluation.status === 'Major NC';
  const ncPart = isNc ? ` (${evaluation.ncStatus})` : '';
  return `${statusPart}${ncPart}`;
}

export function MergeDraftModal({
  fileName,
  preview,
  onCancel,
  onConfirmMerge,
}: MergeDraftModalProps) {
  const [conflictResolutions, setConflictResolutions] = useState<
    Record<string, MergeConflictResolution>
  >(() => {
    const initial: Record<string, MergeConflictResolution> = {};
    for (const conflict of preview.conflicts) {
      initial[conflict.clauseId] = 'keep-current';
    }
    return initial;
  });

  const [includeMissingSchemes, setIncludeMissingSchemes] = useState<boolean>(
    preview.missingSchemesInCurrent.length > 0,
  );
  const [fillBlankDetailsAndIntro, setFillBlankDetailsAndIntro] =
    useState<boolean>(false);
  const [fillBlankConclusion, setFillBlankConclusion] =
    useState<boolean>(false);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCancel();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onCancel]);

  const setAllConflicts = (resolution: MergeConflictResolution) => {
    const next: Record<string, MergeConflictResolution> = {};
    for (const conflict of preview.conflicts) {
      next[conflict.clauseId] = resolution;
    }
    setConflictResolutions(next);
  };

  const incomingConflictOverrides = preview.conflicts.filter(
    (c) => conflictResolutions[c.clauseId] === 'use-incoming',
  ).length;

  const hasChangesToApply =
    preview.additions.length > 0 ||
    incomingConflictOverrides > 0 ||
    (includeMissingSchemes && preview.missingSchemesInCurrent.length > 0) ||
    (fillBlankDetailsAndIntro && preview.fillableDetailFieldsCount > 0) ||
    (fillBlankConclusion && preview.fillableConclusionFieldsCount > 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="merge-draft-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onCancel();
        }
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1E3A5F]/10 text-[#1E3A5F]">
              <GitMerge className="h-4 w-4" />
            </div>
            <div>
              <h2
                id="merge-draft-modal-title"
                className="text-base font-semibold text-slate-900"
              >
                Merge Draft Preview
              </h2>
              <p className="text-xs text-slate-500">
                Incoming file: <span className="font-medium text-slate-700">{fileName}</span>
                {preview.incomingCompanyName
                  ? ` · ${preview.incomingCompanyName}`
                  : ''}
                {preview.incomingProjectNumber
                  ? ` (${preview.incomingProjectNumber})`
                  : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close merge preview"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="space-y-4 overflow-y-auto px-5 py-4">
          {/* Summary Stats */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5">
              <div className="text-[0.6875rem] font-medium text-emerald-800">
                New Clauses to Merge
              </div>
              <div className="mt-0.5 text-xl font-bold text-emerald-900">
                {preview.additions.length}
              </div>
            </div>

            <div
              className={`rounded-xl border px-3.5 py-2.5 ${
                preview.conflicts.length > 0
                  ? 'border-amber-200 bg-amber-50/80'
                  : 'border-slate-200 bg-slate-50'
              }`}
            >
              <div
                className={`text-[0.6875rem] font-medium ${
                  preview.conflicts.length > 0
                    ? 'text-amber-800'
                    : 'text-slate-600'
                }`}
              >
                Conflicting Clauses
              </div>
              <div
                className={`mt-0.5 text-xl font-bold ${
                  preview.conflicts.length > 0
                    ? 'text-amber-900'
                    : 'text-slate-900'
                }`}
              >
                {preview.conflicts.length}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
              <div className="text-[0.6875rem] font-medium text-slate-600">
                Already Identical
              </div>
              <div className="mt-0.5 text-xl font-bold text-slate-900">
                {preview.identicalCount}
              </div>
            </div>
          </div>

          {/* Breakdown of New Clauses by Sheet */}
          {preview.sheetBreakdown.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/40 px-3.5 py-2.5 text-xs text-emerald-900">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <span className="font-medium">Will auto-add:</span>
              {preview.sheetBreakdown.map((item) => (
                <span
                  key={item.sheetName}
                  className="rounded-full border border-emerald-200 bg-white px-2.5 py-0.5 text-[0.6875rem] font-semibold text-emerald-800"
                >
                  {item.sheetName}: {item.count}
                </span>
              ))}
            </div>
          )}

          {/* Missing Schemes Check */}
          {preview.missingSchemesInCurrent.length > 0 && (
            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50/70 p-3 text-xs text-sky-900">
              <input
                type="checkbox"
                checked={includeMissingSchemes}
                onChange={(e) => setIncludeMissingSchemes(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-sky-300 text-[#1E3A5F] focus:ring-[#1E3A5F]"
              />
              <div>
                <span className="font-semibold">
                  Enable additional scheme(s):{' '}
                  {preview.missingSchemesInCurrent
                    .map((s) => `ISO ${s}`)
                    .join(', ')}
                </span>
                <p className="mt-0.5 text-sky-800">
                  The incoming draft includes scheme(s) not currently selected in
                  your open audit. Keep this checked so merged clauses appear in
                  your workbook and exports.
                </p>
              </div>
            </label>
          )}

          {/* Optional Blank Details/Intro Fill */}
          {preview.fillableDetailFieldsCount > 0 && (
            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-800">
              <input
                type="checkbox"
                checked={fillBlankDetailsAndIntro}
                onChange={(e) => setFillBlankDetailsAndIntro(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#1E3A5F] focus:ring-[#1E3A5F]"
              />
              <div>
                <span className="font-semibold">
                  Also fill {preview.fillableDetailFieldsCount} blank field
                  {preview.fillableDetailFieldsCount === 1 ? '' : 's'} in Audit
                  Details &amp; Introduction
                </span>
                <p className="mt-0.5 text-slate-600">
                  Only empty fields will be filled — your existing details will
                  not be overwritten.
                </p>
              </div>
            </label>
          )}

          {/* Optional Blank Conclusion Fill */}
          {preview.fillableConclusionFieldsCount > 0 && (
            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-800">
              <input
                type="checkbox"
                checked={fillBlankConclusion}
                onChange={(e) => setFillBlankConclusion(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#1E3A5F] focus:ring-[#1E3A5F]"
              />
              <div>
                <span className="font-semibold">
                  Also fill {preview.fillableConclusionFieldsCount} blank field
                  {preview.fillableConclusionFieldsCount === 1 ? '' : 's'} in
                  Findings &amp; Conclusion
                </span>
                <p className="mt-0.5 text-slate-600">
                  Only empty Audit Conclusion, Certification Recommendation,
                  Auditor Declaration, and Follow-up fields will be filled;
                  your existing selections will not be overwritten.
                </p>
              </div>
            </label>
          )}

          {/* Empty State if Nothing New */}
          {preview.additions.length === 0 &&
            preview.conflicts.length === 0 &&
            preview.missingSchemesInCurrent.length === 0 &&
            preview.fillableDetailFieldsCount === 0 &&
            preview.fillableConclusionFieldsCount === 0 && (
              <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                <span>
                  This file does not contain any new clause evaluations or blank
                  fields to merge into your current audit.
                </span>
              </div>
            )}

          {/* Conflict Resolution List */}
          {preview.conflicts.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-900">
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                  <span>
                    Resolve {preview.conflicts.length} Conflicting Clause
                    {preview.conflicts.length === 1 ? '' : 's'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setAllConflicts('keep-current')}
                    className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[0.6875rem] font-medium text-slate-700 transition hover:bg-slate-50"
                  >
                    Keep All Current
                  </button>
                  <button
                    type="button"
                    onClick={() => setAllConflicts('use-incoming')}
                    className="rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-[0.6875rem] font-medium text-amber-900 transition hover:bg-amber-100"
                  >
                    Use All Incoming
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                {preview.conflicts.map((conflict) => {
                  const decision =
                    conflictResolutions[conflict.clauseId] ?? 'keep-current';
                  return (
                    <div
                      key={conflict.clauseId}
                      className="rounded-xl border border-slate-200 bg-white p-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-xs font-semibold text-slate-900">
                          {conflict.clauseTitle}
                        </div>
                        <span className="text-[0.6875rem] text-slate-400">
                          {conflict.sheetName}
                        </span>
                      </div>

                      <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <button
                          type="button"
                          onClick={() =>
                            setConflictResolutions((prev) => ({
                              ...prev,
                              [conflict.clauseId]: 'keep-current',
                            }))
                          }
                          className={`rounded-lg border p-2.5 text-left transition ${
                            decision === 'keep-current'
                              ? 'border-[#1E3A5F] bg-[#1E3A5F]/5 ring-1 ring-[#1E3A5F]'
                              : 'border-slate-200 bg-slate-50/60 hover:border-slate-300'
                          }`}
                        >
                          <div className="flex items-center justify-between text-[0.6875rem] font-semibold">
                            <span className="text-slate-600">Keep Current</span>
                            <span className="text-[#1E3A5F]">
                              {formatEvaluationSummary(conflict.current)}
                            </span>
                          </div>
                          <p className="mt-1 line-clamp-2 text-[0.6875rem] text-slate-600">
                            {conflict.currentOutcome || 'No audit outcome'}
                          </p>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setConflictResolutions((prev) => ({
                              ...prev,
                              [conflict.clauseId]: 'use-incoming',
                            }))
                          }
                          className={`rounded-lg border p-2.5 text-left transition ${
                            decision === 'use-incoming'
                              ? 'border-[#0090D0] bg-[#0090D0]/5 ring-1 ring-[#0090D0]'
                              : 'border-slate-200 bg-slate-50/60 hover:border-slate-300'
                          }`}
                        >
                          <div className="flex items-center justify-between text-[0.6875rem] font-semibold">
                            <span className="text-slate-600">Use Incoming</span>
                            <span className="text-[#0090D0]">
                              {formatEvaluationSummary(conflict.incoming)}
                            </span>
                          </div>
                          <p className="mt-1 line-clamp-2 text-[0.6875rem] text-slate-600">
                            {conflict.incomingOutcome || 'No audit outcome'}
                          </p>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50 px-5 py-3.5">
          <div className="text-xs text-slate-500">
            {preview.additions.length + incomingConflictOverrides} clause
            {preview.additions.length + incomingConflictOverrides === 1
              ? ''
              : 's'}{' '}
            will be updated
          </div>

          <button
            type="button"
            disabled={!hasChangesToApply}
            onClick={() =>
              onConfirmMerge({
                conflictResolutions,
                includeMissingSchemes,
                fillBlankDetailsAndIntro,
                fillBlankConclusion,
              })
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A5F] px-4 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#162d4a] disabled:opacity-50"
          >
            <GitMerge className="h-3.5 w-3.5" />
            <span>Merge Into Current Audit</span>
          </button>
        </div>
      </div>
    </div>
  );
}
