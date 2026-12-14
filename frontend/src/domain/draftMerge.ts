import { getEffectiveOutcomeText } from './auditRules';
import type {
  AuditConclusionState,
  AuditReport,
  ClauseDefinition,
  ClauseEvaluation,
  ClauseSheetDefinition,
  IsoScheme,
} from '../types/audit';

export type MergeConflictResolution = 'keep-current' | 'use-incoming';

export interface ClauseMergeAddition {
  clauseId: string;
  clauseTitle: string;
  sheetName: string;
  incoming: ClauseEvaluation;
}

export interface ClauseMergeConflict {
  clauseId: string;
  clauseTitle: string;
  sheetName: string;
  current: ClauseEvaluation;
  incoming: ClauseEvaluation;
  currentOutcome: string;
  incomingOutcome: string;
}

export interface SheetAdditionBreakdown {
  sheetName: string;
  count: number;
}

export interface DraftMergePreview {
  incomingCompanyName: string;
  incomingProjectNumber: string;
  incomingSchemes: IsoScheme[];
  missingSchemesInCurrent: IsoScheme[];
  additions: ClauseMergeAddition[];
  sheetBreakdown: SheetAdditionBreakdown[];
  conflicts: ClauseMergeConflict[];
  identicalCount: number;
  fillableDetailFieldsCount: number;
  fillableConclusionFieldsCount: number;
}

export interface MergeOptions {
  conflictResolutions: Readonly<Record<string, MergeConflictResolution>>;
  includeMissingSchemes: boolean;
  fillBlankDetailsAndIntro: boolean;
  fillBlankConclusion: boolean;
}

export function isEvaluationFilled(
  evaluation: ClauseEvaluation | undefined,
): evaluation is ClauseEvaluation {
  if (!evaluation) {
    return false;
  }
  return (
    evaluation.status !== null ||
    (evaluation.customOutcome !== null &&
      evaluation.customOutcome.trim().length > 0)
  );
}

function areEvaluationsEqual(
  clause: ClauseDefinition,
  a: ClauseEvaluation,
  b: ClauseEvaluation,
): boolean {
  if (a.status !== b.status) {
    return false;
  }
  if (
    getEffectiveOutcomeText(clause, a).trim() !==
    getEffectiveOutcomeText(clause, b).trim()
  ) {
    return false;
  }
  const isNc = a.status === 'Minor NC' || a.status === 'Major NC';
  if (isNc && a.ncStatus !== b.ncStatus) {
    return false;
  }
  return true;
}

function countFillableDetailFields(
  current: AuditReport,
  incoming: AuditReport,
): number {
  let count = 0;

  if (!current.details.auditType && incoming.details.auditType) count += 1;
  if (!current.details.companyName.trim() && incoming.details.companyName.trim()) {
    count += 1;
  }
  if (!current.details.auditStartDate && incoming.details.auditStartDate) {
    count += 1;
  }
  if (!current.details.auditEndDate && incoming.details.auditEndDate) {
    count += 1;
  }
  if (
    !current.details.cuProjectNumber.trim() &&
    incoming.details.cuProjectNumber.trim()
  ) {
    count += 1;
  }
  if (!current.details.teamLeader.trim() && incoming.details.teamLeader.trim()) {
    count += 1;
  }
  if (!current.details.teamMembers.trim() && incoming.details.teamMembers.trim()) {
    count += 1;
  }
  if (
    !current.details.reportCompletedDate &&
    incoming.details.reportCompletedDate
  ) {
    count += 1;
  }
  if (
    !current.introduction.scopeOfCertification.trim() &&
    incoming.introduction.scopeOfCertification.trim()
  ) {
    count += 1;
  }
  if (
    !current.introduction.accreditedLegalEntity &&
    incoming.introduction.accreditedLegalEntity
  ) {
    count += 1;
  }

  return count;
}

function countFillableConclusionFields(
  current: AuditConclusionState,
  incoming: AuditConclusionState,
): number {
  let count = 0;

  const willFillConclusions =
    current.selectedConclusions.length === 0 &&
    incoming.selectedConclusions.length > 0;
  if (willFillConclusions) {
    count += 1;
  }

  const effectiveConclusions = willFillConclusions
    ? incoming.selectedConclusions
    : current.selectedConclusions;
  if (
    effectiveConclusions.includes('corrective_actions_due') &&
    !current.correctiveActionDueDate &&
    incoming.correctiveActionDueDate
  ) {
    count += 1;
  }

  if (
    !current.certificationRecommendation &&
    incoming.certificationRecommendation
  ) {
    count += 1;
  }

  if (
    !current.auditorDeclarationAccepted &&
    incoming.auditorDeclarationAccepted
  ) {
    count += 1;
  }

  const willFillFollowUp =
    !current.followUpRequired && Boolean(incoming.followUpRequired);
  if (willFillFollowUp) {
    count += 1;
  }

  const effectiveFollowUp =
    current.followUpRequired || incoming.followUpRequired;
  if (
    effectiveFollowUp === 'Yes' &&
    !current.followUpComment.trim() &&
    incoming.followUpComment.trim()
  ) {
    count += 1;
  }

  if (!current.nextAuditDate && incoming.nextAuditDate) {
    count += 1;
  }

  return count;
}

function mergeBlankConclusionFields(
  current: AuditConclusionState,
  incoming: AuditConclusionState,
): AuditConclusionState {
  const selectedConclusions =
    current.selectedConclusions.length > 0
      ? [...current.selectedConclusions]
      : [...incoming.selectedConclusions];

  const correctiveActionDueDate = selectedConclusions.includes(
    'corrective_actions_due',
  )
    ? current.correctiveActionDueDate || incoming.correctiveActionDueDate
    : current.correctiveActionDueDate;

  const followUpRequired =
    current.followUpRequired || incoming.followUpRequired;

  const followUpComment =
    followUpRequired === 'Yes'
      ? current.followUpComment.trim()
        ? current.followUpComment
        : incoming.followUpComment
      : current.followUpComment;

  return {
    selectedConclusions,
    correctiveActionDueDate,
    certificationRecommendation:
      current.certificationRecommendation ||
      incoming.certificationRecommendation,
    auditorDeclarationAccepted:
      current.auditorDeclarationAccepted ||
      incoming.auditorDeclarationAccepted,
    followUpRequired,
    followUpComment,
    nextAuditDate: current.nextAuditDate || incoming.nextAuditDate,
  };
}

export function analyzeDraftMerge(
  current: AuditReport,
  incoming: AuditReport,
  sheets: readonly ClauseSheetDefinition[],
): DraftMergePreview {
  const additions: ClauseMergeAddition[] = [];
  const conflicts: ClauseMergeConflict[] = [];
  const sheetCounts = new Map<string, number>();
  let identicalCount = 0;

  for (const sheet of sheets) {
    for (const clause of sheet.clauses) {
      const currentEval = current.evaluations[clause.id];
      const incomingEval = incoming.evaluations[clause.id];

      const hasCurrent = isEvaluationFilled(currentEval);
      const hasIncoming = isEvaluationFilled(incomingEval);

      if (!hasIncoming) {
        continue;
      }

      if (!hasCurrent) {
        additions.push({
          clauseId: clause.id,
          clauseTitle: clause.title,
          sheetName: sheet.sheetName,
          incoming: incomingEval,
        });
        sheetCounts.set(
          sheet.sheetName,
          (sheetCounts.get(sheet.sheetName) ?? 0) + 1,
        );
      } else if (areEvaluationsEqual(clause, currentEval, incomingEval)) {
        identicalCount += 1;
      } else {
        conflicts.push({
          clauseId: clause.id,
          clauseTitle: clause.title,
          sheetName: sheet.sheetName,
          current: currentEval,
          incoming: incomingEval,
          currentOutcome: getEffectiveOutcomeText(clause, currentEval).trim(),
          incomingOutcome: getEffectiveOutcomeText(clause, incomingEval).trim(),
        });
      }
    }
  }

  const sheetBreakdown: SheetAdditionBreakdown[] = [];
  for (const sheet of sheets) {
    const count = sheetCounts.get(sheet.sheetName);
    if (count && count > 0) {
      sheetBreakdown.push({ sheetName: sheet.sheetName, count });
    }
  }

  const missingSchemesInCurrent = incoming.details.schemes.filter(
    (scheme) => !current.details.schemes.includes(scheme),
  );

  return {
    incomingCompanyName: incoming.details.companyName.trim(),
    incomingProjectNumber: incoming.details.cuProjectNumber.trim(),
    incomingSchemes: [...incoming.details.schemes],
    missingSchemesInCurrent,
    additions,
    sheetBreakdown,
    conflicts,
    identicalCount,
    fillableDetailFieldsCount: countFillableDetailFields(current, incoming),
    fillableConclusionFieldsCount: countFillableConclusionFields(
      current.conclusion,
      incoming.conclusion,
    ),
  };
}

export function applyDraftMerge(
  current: AuditReport,
  incoming: AuditReport,
  preview: DraftMergePreview,
  options: MergeOptions,
): AuditReport {
  const nextEvaluations: Record<string, ClauseEvaluation> = {
    ...current.evaluations,
  };

  for (const addition of preview.additions) {
    nextEvaluations[addition.clauseId] = { ...addition.incoming };
  }

  for (const conflict of preview.conflicts) {
    const decision =
      options.conflictResolutions[conflict.clauseId] ?? 'keep-current';
    if (decision === 'use-incoming') {
      nextEvaluations[conflict.clauseId] = { ...conflict.incoming };
    }
  }

  const nextSchemes: IsoScheme[] = options.includeMissingSchemes
    ? [
        ...current.details.schemes,
        ...preview.missingSchemesInCurrent.filter(
          (s) => !current.details.schemes.includes(s),
        ),
      ]
    : [...current.details.schemes];

  const nextDetails = options.fillBlankDetailsAndIntro
    ? {
        auditType: current.details.auditType || incoming.details.auditType,
        companyName: current.details.companyName.trim()
          ? current.details.companyName
          : incoming.details.companyName,
        schemes: nextSchemes,
        auditStartDate:
          current.details.auditStartDate || incoming.details.auditStartDate,
        auditEndDate:
          current.details.auditEndDate || incoming.details.auditEndDate,
        cuProjectNumber: current.details.cuProjectNumber.trim()
          ? current.details.cuProjectNumber
          : incoming.details.cuProjectNumber,
        teamLeader: current.details.teamLeader.trim()
          ? current.details.teamLeader
          : incoming.details.teamLeader,
        teamMembers: current.details.teamMembers.trim()
          ? current.details.teamMembers
          : incoming.details.teamMembers,
        reportCompletedDate:
          current.details.reportCompletedDate ||
          incoming.details.reportCompletedDate,
      }
    : {
        ...current.details,
        schemes: nextSchemes,
      };

  const nextIntroduction = options.fillBlankDetailsAndIntro
    ? {
        scopeOfCertification: current.introduction.scopeOfCertification.trim()
          ? current.introduction.scopeOfCertification
          : incoming.introduction.scopeOfCertification,
        accreditedLegalEntity:
          current.introduction.accreditedLegalEntity ||
          incoming.introduction.accreditedLegalEntity,
      }
    : { ...current.introduction };

  const nextConclusion: AuditConclusionState = options.fillBlankConclusion
    ? mergeBlankConclusionFields(current.conclusion, incoming.conclusion)
    : {
        ...current.conclusion,
        selectedConclusions: [...current.conclusion.selectedConclusions],
      };

  return {
    ...current,
    details: nextDetails,
    introduction: nextIntroduction,
    evaluations: nextEvaluations,
    conclusion: nextConclusion,
  };
}
