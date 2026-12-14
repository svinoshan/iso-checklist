import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Info,
  RotateCcw,
  X,
} from 'lucide-react';
import {
  getClauseEvaluation,
  getEffectiveOutcomeText,
  getVisibleClausesForSheet,
  hasCustomOutcome,
  isNcStatus,
  resolveOutcomeText,
} from '../domain/auditRules';
import type {
  ClauseDefinition,
  ClauseEvaluation,
  ClauseSheetDefinition,
  ClauseStatus,
  IsoScheme,
  NcResolutionStatus,
} from '../types/audit';

interface ClauseChecklistStepProps {
  sheet: ClauseSheetDefinition;
  selectedSchemes: readonly IsoScheme[];
  evaluations: Readonly<Record<string, ClauseEvaluation>>;
  onUpdateEvaluation: (clauseId: string, updated: ClauseEvaluation) => void;
  onGoToDetails: () => void;
}

interface PendingStatusChange {
  clause: ClauseDefinition;
  nextStatus: ClauseStatus;
}

interface AutoResizeTextareaProps {
  id: string;
  ariaLabel: string;
  value: string;
  layoutTick: number;
  onChange: (value: string) => void;
  placeholder: string;
  className: string;
}

function AutoResizeTextarea({
  id,
  ariaLabel,
  value,
  layoutTick,
  onChange,
  placeholder,
  className,
}: AutoResizeTextareaProps) {
  const ref = useRef<HTMLTextAreaElement | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || el.offsetParent === null) {
      return;
    }
    const scrollContainer = el.closest('.overflow-y-auto');
    const savedScrollTop = scrollContainer?.scrollTop ?? null;

    el.style.height = 'auto';
    el.style.height = `${Math.max(el.scrollHeight, 56)}px`;

    if (scrollContainer && savedScrollTop !== null) {
      scrollContainer.scrollTop = savedScrollTop;
    }
  }, [value, layoutTick]);

  return (
    <textarea
      ref={ref}
      id={id}
      aria-label={ariaLabel}
      rows={2}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className={className}
    />
  );
}

interface ExpandableDescriptionProps {
  text: string;
  expanded: boolean;
  layoutTick: number;
  onToggle: () => void;
}

function ExpandableDescription({
  text,
  expanded,
  layoutTick,
  onToggle,
}: ExpandableDescriptionProps) {
  const ref = useRef<HTMLParagraphElement | null>(null);
  const [isTruncated, setIsTruncated] = useState(false);

  useLayoutEffect(() => {
    if (expanded) {
      return;
    }
    const el = ref.current;
    if (!el || el.offsetParent === null) {
      return;
    }
    setIsTruncated(el.scrollHeight > el.clientHeight + 2);
  }, [text, expanded, layoutTick]);

  return (
    <>
      <p
        ref={ref}
        className={`mt-1 leading-snug text-slate-600 ${
          expanded ? '' : 'line-clamp-3'
        }`}
      >
        {text}
      </p>
      {(expanded || isTruncated) && (
        <button
          type="button"
          onClick={onToggle}
          className="mt-1 inline-flex items-center gap-0.5 text-[0.6875rem] font-medium text-[#1E3A5F] hover:underline"
        >
          {expanded ? (
            <>
              <span>Less</span>
              <ChevronUp className="h-3 w-3" />
            </>
          ) : (
            <>
              <span>Full description</span>
              <ChevronDown className="h-3 w-3" />
            </>
          )}
        </button>
      )}
    </>
  );
}

const STANDARD_STATUSES: readonly ClauseStatus[] = [
  'Comply',
  'Observation',
  'Minor NC',
  'Major NC',
];

const SHORT_STATUS_LABELS: Record<ClauseStatus, string> = {
  Comply: 'Comply',
  Observation: 'Obs',
  'Minor NC': 'Minor NC',
  'Major NC': 'Major NC',
  'N/A': 'N/A',
};

const SCHEME_BADGE_STYLES: Record<IsoScheme, string> = {
  '9001': 'bg-sky-50 text-sky-700 border-sky-200',
  '14001': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  '45001': 'bg-amber-50 text-amber-800 border-amber-200',
};

function getStatusButtonClass(status: ClauseStatus, active: boolean): string {
  if (!active) {
    return 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50';
  }
  switch (status) {
    case 'Comply':
      return 'border-emerald-600 bg-emerald-600 text-white';
    case 'Observation':
      return 'border-blue-600 bg-blue-600 text-white';
    case 'Minor NC':
      return 'border-amber-500 bg-amber-500 text-white';
    case 'Major NC':
      return 'border-red-600 bg-red-600 text-white';
    case 'N/A':
      return 'border-slate-600 bg-slate-600 text-white';
  }
}

function getOutcomeAccentClass(status: ClauseStatus | null): string {
  switch (status) {
    case 'Comply':
      return 'border-l-emerald-500 bg-emerald-50/25';
    case 'Observation':
      return 'border-l-blue-500 bg-blue-50/25';
    case 'Minor NC':
      return 'border-l-amber-500 bg-amber-50/35';
    case 'Major NC':
      return 'border-l-red-500 bg-red-50/35';
    case 'N/A':
      return 'border-l-slate-400 bg-slate-50';
    default:
      return 'border-l-slate-200 bg-slate-50/40';
  }
}

export function ClauseChecklistStep({
  sheet,
  selectedSchemes,
  evaluations,
  onUpdateEvaluation,
  onGoToDetails,
}: ClauseChecklistStepProps) {
  const [expandedDescriptions, setExpandedDescriptions] = useState<
    Record<string, boolean>
  >({});
  const [pendingStatusChange, setPendingStatusChange] =
    useState<PendingStatusChange | null>(null);
  const [layoutTick, setLayoutTick] = useState(0);

  useEffect(() => {
    const bumpLayout = () => setLayoutTick((tick) => tick + 1);
    window.addEventListener('resize', bumpLayout);
    const observer = new MutationObserver(bumpLayout);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['style'],
    });
    return () => {
      window.removeEventListener('resize', bumpLayout);
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!pendingStatusChange) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setPendingStatusChange(null);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [pendingStatusChange]);

  const visibleClauses = getVisibleClausesForSheet(
    sheet,
    selectedSchemes,
    evaluations,
  );

  const evaluatedCount = visibleClauses.filter(
    (clause) => getClauseEvaluation(evaluations, clause.id).status !== null,
  ).length;

  const hiddenCount = sheet.clauses.length - visibleClauses.length;

  const toggleDescriptionExpand = (clauseId: string) => {
    setExpandedDescriptions((prev) => ({
      ...prev,
      [clauseId]: !prev[clauseId],
    }));
  };

  const applyStatusUpdate = (
    clause: ClauseDefinition,
    nextStatus: ClauseStatus,
    keepCustomText: boolean,
  ) => {
    const current = getClauseEvaluation(evaluations, clause.id);
    const nextNcStatus: NcResolutionStatus = isNcStatus(nextStatus)
      ? current.ncStatus
      : 'Open';
    onUpdateEvaluation(clause.id, {
      status: nextStatus,
      ncStatus: nextNcStatus,
      customOutcome: keepCustomText ? current.customOutcome : null,
    });
  };

  const handleStatusClick = (
    clause: ClauseDefinition,
    nextStatus: ClauseStatus,
  ) => {
    const current = getClauseEvaluation(evaluations, clause.id);
    if (current.status === nextStatus) {
      return;
    }

    const currentTemplate = resolveOutcomeText(clause, current.status);
    const nextTemplate = resolveOutcomeText(clause, nextStatus);
    const edited = hasCustomOutcome(clause, current);

    // If customized and switching to a status with a different standard outcome template, ask first
    if (edited && currentTemplate !== nextTemplate) {
      setPendingStatusChange({ clause, nextStatus });
      return;
    }

    // If Comply <-> Observation (same template), preserve custom edits seamlessly
    applyStatusUpdate(clause, nextStatus, edited);
  };

  const handleNcStatusChange = (
    clauseId: string,
    ncStatus: NcResolutionStatus,
  ) => {
    const current = getClauseEvaluation(evaluations, clauseId);
    onUpdateEvaluation(clauseId, { ...current, ncStatus });
  };

  const handleOutcomeChange = (clause: ClauseDefinition, nextText: string) => {
    const current = getClauseEvaluation(evaluations, clause.id);
    const defaultText = resolveOutcomeText(clause, current.status);
    onUpdateEvaluation(clause.id, {
      ...current,
      customOutcome: nextText === defaultText ? null : nextText,
    });
  };

  const handleResetOutcome = (clauseId: string) => {
    const current = getClauseEvaluation(evaluations, clauseId);
    onUpdateEvaluation(clauseId, {
      ...current,
      customOutcome: null,
    });
  };

  if (selectedSchemes.length === 0) {
    return (
      <section className="rounded-xl border border-amber-200 bg-amber-50 p-5">
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <h2 className="text-sm font-semibold text-amber-900">
              No ISO Scheme Selected
            </h2>
            <p className="mt-1 text-xs text-amber-800">
              Select one or more schemes (ISO 9001, ISO 14001, ISO 45001) in
              Audit Details to load the applicable clauses for {sheet.sheetName}.
            </p>
            <button
              type="button"
              onClick={onGoToDetails}
              className="mt-3 rounded-md bg-[#1E3A5F] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#162d4a]"
            >
              Go to Audit Details
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
      {/* Compact Sheet Subheader Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/80 px-4 py-2.5">
        <div className="flex flex-wrap items-baseline gap-2">
          <h2 className="text-sm font-semibold text-slate-900">
            {sheet.sheetName}
          </h2>
          <span className="text-xs text-slate-500">
            {visibleClauses.length} applicable clause
            {visibleClauses.length === 1 ? '' : 's'}
            {hiddenCount > 0 ? ` · ${hiddenCount} hidden` : ''}
          </span>
        </div>

        <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
          <span>Evaluated:</span>
          <span className="rounded-full bg-[#1E3A5F]/10 px-2.5 py-0.5 font-semibold text-[#1E3A5F]">
            {evaluatedCount} / {visibleClauses.length}
          </span>
        </div>
      </div>

      {/* Desktop Workbook Grid (3 Spacious Columns: Clause | Status | Editable Audit Outcome) */}
      <div className="hidden max-h-[calc(100vh-205px)] overflow-y-auto lg:block">
        <table className="w-full table-fixed border-collapse text-left">
          <thead className="sticky top-0 z-10 bg-[#1E3A5F] text-xs font-semibold text-white shadow-xs">
            <tr className="divide-x divide-white/15">
              <th className="w-[30%] px-3 py-2">Clause &amp; Description</th>
              <th className="w-[18%] px-3 py-2">Status</th>
              <th className="w-[52%] px-3 py-2">
                Audit Outcome (Auto-filled · Editable)
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 text-xs">
            {visibleClauses.map((clause, index) => {
              const evaluation = getClauseEvaluation(evaluations, clause.id);
              const outcomeText = getEffectiveOutcomeText(clause, evaluation);
              const isCustomized = hasCustomOutcome(clause, evaluation);
              const statuses: readonly ClauseStatus[] =
                clause.supportsNotApplicable
                  ? [...STANDARD_STATUSES, 'N/A']
                  : STANDARD_STATUSES;
              const isSchemeSpecific = clause.applicableSchemes.length < 3;
              const showNcToggle = isNcStatus(evaluation.status);
              const isDescExpanded = Boolean(expandedDescriptions[clause.id]);

              return (
                <tr
                  key={clause.id}
                  className={`divide-x divide-slate-200 align-top transition-colors hover:bg-sky-50/35 ${
                    index % 2 === 1 ? 'bg-slate-50/45' : 'bg-white'
                  }`}
                >
                  {/* Column 1: Clause Title, Scheme Pill & Expandable Description */}
                  <td className="px-3 py-2.5">
                    <div className="flex flex-wrap items-start justify-between gap-1">
                      <span className="font-semibold text-slate-900">
                        {clause.title}
                      </span>
                      {isSchemeSpecific && (
                        <div className="flex flex-wrap gap-1">
                          {clause.applicableSchemes.map((scheme) => (
                            <span
                              key={scheme}
                              className={`rounded border px-1.5 py-0.5 text-[0.625rem] font-medium ${SCHEME_BADGE_STYLES[scheme]}`}
                            >
                              {scheme}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    <ExpandableDescription
                      text={clause.description}
                      expanded={isDescExpanded}
                      layoutTick={layoutTick}
                      onToggle={() => toggleDescriptionExpand(clause.id)}
                    />
                  </td>

                  {/* Column 2: Compact Status Controls + Conditional NC Open/Closed */}
                  <td className="px-3 py-2.5">
                    <div className="flex flex-wrap gap-1">
                      {statuses.map((status) => (
                        <button
                          key={status}
                          type="button"
                          title={status}
                          onClick={() => handleStatusClick(clause, status)}
                          className={`rounded border px-2 py-1 text-[0.6875rem] font-semibold transition ${getStatusButtonClass(
                            status,
                            evaluation.status === status,
                          )}`}
                        >
                          {SHORT_STATUS_LABELS[status]}
                        </button>
                      ))}
                    </div>

                    {showNcToggle && (
                      <div className="mt-2 flex items-center gap-1.5">
                        <span className="text-[0.625rem] font-semibold tracking-wide text-slate-500 uppercase">
                          NC:
                        </span>
                        <div className="inline-flex rounded border border-slate-200 bg-white p-0.5">
                          {(['Open', 'Closed'] as const).map((ncOption) => {
                            const active = evaluation.ncStatus === ncOption;
                            return (
                              <button
                                key={ncOption}
                                type="button"
                                onClick={() =>
                                  handleNcStatusChange(clause.id, ncOption)
                                }
                                className={`rounded px-2 py-0.5 text-[0.625rem] font-semibold transition ${
                                  active
                                    ? ncOption === 'Open'
                                      ? 'bg-red-600 text-white'
                                      : 'bg-emerald-600 text-white'
                                    : 'text-slate-600 hover:text-slate-900'
                                }`}
                              >
                                {ncOption}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {clause.id === '8.3' && evaluation.status === 'N/A' && (
                      <div className="mt-1.5 flex items-center gap-1 text-[0.6875rem] text-slate-600">
                        <Info className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span>8.3.1–8.3.6 hidden</span>
                      </div>
                    )}
                  </td>

                  {/* Column 3: Full Directly-Editable Audit Outcome */}
                  <td className="px-3 py-2">
                    {evaluation.status === null ? (
                      <div className="rounded border border-dashed border-slate-200 bg-slate-50/60 px-3 py-2.5 italic text-slate-400">
                        Select a status to populate and edit the audit outcome.
                      </div>
                    ) : (
                      <div className="space-y-1">
                        {isCustomized && (
                          <div className="flex items-center justify-between gap-2">
                            <span className="rounded bg-sky-50 px-1.5 py-0.5 text-[0.625rem] font-semibold text-sky-700">
                              Edited
                            </span>
                            <button
                              type="button"
                              onClick={() => handleResetOutcome(clause.id)}
                              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[0.6875rem] font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
                              title="Restore standard audit outcome text"
                            >
                              <RotateCcw className="h-3 w-3" />
                              <span>Reset to default</span>
                            </button>
                          </div>
                        )}
                        <AutoResizeTextarea
                          id={`outcome-grid-${clause.id}`}
                          ariaLabel={`Audit outcome for ${clause.title}`}
                          value={outcomeText}
                          layoutTick={layoutTick}
                          onChange={(val) => handleOutcomeChange(clause, val)}
                          placeholder="Enter audit outcome, verified activities, records, or finding details..."
                          className={`block w-full resize-none overflow-hidden rounded border border-slate-200 border-l-3 px-2.5 py-1.5 text-xs leading-relaxed text-slate-800 transition focus:border-[#1E3A5F] focus:bg-white focus:ring-1 focus:ring-[#1E3A5F] focus:outline-none ${getOutcomeAccentClass(
                            evaluation.status,
                          )}`}
                        />
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Responsive Compact Cards for Mobile / Small Tablets (< lg) */}
      <div className="divide-y divide-slate-200 lg:hidden">
        {visibleClauses.map((clause) => {
          const evaluation = getClauseEvaluation(evaluations, clause.id);
          const outcomeText = getEffectiveOutcomeText(clause, evaluation);
          const isCustomized = hasCustomOutcome(clause, evaluation);
          const statuses: readonly ClauseStatus[] = clause.supportsNotApplicable
            ? [...STANDARD_STATUSES, 'N/A']
            : STANDARD_STATUSES;
          const isSchemeSpecific = clause.applicableSchemes.length < 3;
          const showNcToggle = isNcStatus(evaluation.status);

          return (
            <article key={clause.id} className="space-y-2.5 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900">
                  {clause.title}
                </h3>
                {isSchemeSpecific && (
                  <div className="flex flex-wrap gap-1">
                    {clause.applicableSchemes.map((scheme) => (
                      <span
                        key={scheme}
                        className={`rounded border px-1.5 py-0.5 text-[0.625rem] font-medium ${SCHEME_BADGE_STYLES[scheme]}`}
                      >
                        ISO {scheme}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <p className="text-xs leading-relaxed text-slate-600">
                {clause.description}
              </p>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {statuses.map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => handleStatusClick(clause, status)}
                      className={`rounded border px-2.5 py-1 text-xs font-semibold transition ${getStatusButtonClass(
                        status,
                        evaluation.status === status,
                      )}`}
                    >
                      {status}
                    </button>
                  ))}
                </div>

                {showNcToggle && (
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-medium text-slate-600">
                      NC:
                    </span>
                    <div className="inline-flex rounded border border-slate-200 bg-white p-0.5">
                      {(['Open', 'Closed'] as const).map((ncOption) => {
                        const active = evaluation.ncStatus === ncOption;
                        return (
                          <button
                            key={ncOption}
                            type="button"
                            onClick={() =>
                              handleNcStatusChange(clause.id, ncOption)
                            }
                            className={`rounded px-2 py-0.5 text-xs font-semibold transition ${
                              active
                                ? ncOption === 'Open'
                                  ? 'bg-red-600 text-white'
                                  : 'bg-emerald-600 text-white'
                                : 'text-slate-600'
                            }`}
                          >
                            {ncOption}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {clause.id === '8.3' && evaluation.status === 'N/A' && (
                <div className="flex items-center gap-1.5 rounded border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700">
                  <Info className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                  <span>
                    Sub-clauses 8.3.1 – 8.3.6 are hidden while 8.3 is N/A.
                  </span>
                </div>
              )}

              {evaluation.status === null ? (
                <div className="rounded border border-dashed border-slate-200 bg-slate-50/60 px-3 py-2 text-xs italic text-slate-400">
                  Select a status above to populate and edit the audit outcome.
                </div>
              ) : (
                <div className="space-y-1">
                  {isCustomized && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded bg-sky-50 px-1.5 py-0.5 text-[0.625rem] font-semibold text-sky-700">
                        Edited
                      </span>
                      <button
                        type="button"
                        onClick={() => handleResetOutcome(clause.id)}
                        className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[0.6875rem] font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>Reset to default</span>
                      </button>
                    </div>
                  )}
                  <AutoResizeTextarea
                    id={`outcome-mobile-${clause.id}`}
                    ariaLabel={`Audit outcome for ${clause.title}`}
                    value={outcomeText}
                    layoutTick={layoutTick}
                    onChange={(val) => handleOutcomeChange(clause, val)}
                    placeholder="Enter audit outcome, verified activities, records, or finding details..."
                    className={`block w-full resize-none overflow-hidden rounded border border-slate-200 border-l-3 px-2.5 py-2 text-xs leading-relaxed text-slate-800 focus:border-[#1E3A5F] focus:bg-white focus:ring-1 focus:ring-[#1E3A5F] focus:outline-none ${getOutcomeAccentClass(
                      evaluation.status,
                    )}`}
                  />
                </div>
              )}
            </article>
          );
        })}
      </div>

      {/* Confirmation Modal when Switching Status on a Customized Outcome */}
      {pendingStatusChange && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="status-switch-modal-title"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setPendingStatusChange(null);
            }
          }}
        >
          <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                <h3
                  id="status-switch-modal-title"
                  className="text-sm font-semibold text-slate-900"
                >
                  Replace Edited Audit Outcome?
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPendingStatusChange(null)}
                className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                aria-label="Cancel status change"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2.5 px-5 py-4 text-xs leading-relaxed text-slate-600">
              <p>
                You have edited the Audit Outcome for{' '}
                <strong className="text-slate-900">
                  {pendingStatusChange.clause.title}
                </strong>
                .
              </p>
              <p>
                Switching to{' '}
                <strong className="text-slate-900">
                  {pendingStatusChange.nextStatus}
                </strong>{' '}
                uses a different standard outcome statement. Would you like to
                replace your text with the standard{' '}
                <strong>{pendingStatusChange.nextStatus}</strong> statement or
                keep your edited text?
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50 px-5 py-3">
              <button
                type="button"
                onClick={() => {
                  applyStatusUpdate(
                    pendingStatusChange.clause,
                    pendingStatusChange.nextStatus,
                    true,
                  );
                  setPendingStatusChange(null);
                }}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
              >
                Keep My Edited Text
              </button>

              <button
                type="button"
                onClick={() => {
                  applyStatusUpdate(
                    pendingStatusChange.clause,
                    pendingStatusChange.nextStatus,
                    false,
                  );
                  setPendingStatusChange(null);
                }}
                className="rounded-lg bg-[#1E3A5F] px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#162d4a]"
              >
                Replace with Standard Text
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
