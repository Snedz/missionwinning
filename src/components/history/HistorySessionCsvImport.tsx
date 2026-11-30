'use client';

/**
 * Workout CSV into local History (`.1112`).
 * File picker, preview, confirm. Merge only. Empty invents nothing.
 * Not the diary-file door. Not a login wall. Not a Feed.
 */

import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { WorkoutCsvImportPreview } from '@/components/workout/WorkoutCsvImportPreview';
import {
  decideApplySessionCsv,
  decideImportSessionCsv,
  type ImportSessionCsvDecision,
  type SessionCsvFormat,
} from '@/lib/history/importSessionCsv';
import {
  csvImportDateRange,
  csvImportExerciseMatchStats,
  csvImportSourceLabel,
} from '@/lib/workout/csvImportPreviewMeta';
import type { CsvFormat } from '@/lib/workout/importCsv';
import { saveWorkoutImportUndoBatch } from '@/lib/workout/workoutImportUndo';
import { readRaw } from '@/lib/storage/safeStorage';
import { STORAGE_KEYS } from '@/lib/storage/keys';
import type { UnitsPref } from '@/lib/units';
import type { CompletedWorkoutLog } from '@/types';

type Props = {
  history: readonly CompletedWorkoutLog[];
  onApply: (next: CompletedWorkoutLog[]) => void;
  onCancel: () => void;
};

function displayUnits(): UnitsPref {
  return readRaw(STORAGE_KEYS.units) === 'imperial' ? 'imperial' : 'metric';
}

function persistFormat(format: SessionCsvFormat): CsvFormat | null {
  if (format === 'set-table-a' || format === 'set-table-b') return format;
  return null;
}

export function HistorySessionCsvImport({ history, onApply, onCancel }: Props) {
  const { t } = useTranslation();
  const fileRef = useRef<HTMLInputElement>(null);
  const [parsed, setParsed] = useState<ImportSessionCsvDecision>({
    kind: 'empty',
    reason: 'blank',
  });
  const ready = parsed.kind === 'ready';
  const apply = ready ? decideApplySessionCsv({ history, parsed }) : null;
  const canMerge = apply?.kind === 'apply';

  function onFile(file: File | undefined): void {
    if (!file) {
      setParsed({ kind: 'empty', reason: 'blank' });
      return;
    }
    void file.text().then(
      (text) => setParsed(decideImportSessionCsv(text, displayUnits())),
      () => setParsed({ kind: 'empty', reason: 'unrecognized' })
    );
  }

  function requestMerge(): void {
    const decision = decideApplySessionCsv({ history, parsed });
    if (decision.kind !== 'apply' || parsed.kind !== 'ready') return;
    saveWorkoutImportUndoBatch({
      format: persistFormat(parsed.format),
      added: decision.added,
      addedIds: decision.addedIds,
    });
    onApply(decision.next);
  }

  const previewMeta = ready
    ? {
        sourceLabel: csvImportSourceLabel(persistFormat(parsed.format)),
        dateRange: csvImportDateRange(parsed.workouts),
        exerciseStats: csvImportExerciseMatchStats(parsed.workouts),
      }
    : null;

  return (
    <div className="space-y-3">
      <input
        ref={fileRef}
        type="file"
        accept=".csv,text/csv"
        className="sr-only"
        data-testid="session-history-csv-file"
        onChange={(e) => onFile(e.target.files?.[0])}
      />
      <Button
        type="button"
        variant="outline"
        className="w-full min-h-[44px] tap-target"
        onClick={() => fileRef.current?.click()}
      >
        {t('historySessionCsvPick', { defaultValue: 'Choose workout CSV' })}
      </Button>
      {ready && previewMeta ? (
        <WorkoutCsvImportPreview
          sourceLabel={previewMeta.sourceLabel}
          workoutCount={parsed.workouts.length}
          setCount={parsed.setCount}
          dateRange={previewMeta.dateRange}
          exerciseStats={previewMeta.exerciseStats}
          skippedRows={parsed.skippedRows}
          duplicates={apply?.kind === 'already' ? apply.duplicates : apply?.kind === 'apply' ? apply.duplicates : 0}
        />
      ) : (
        <p className="text-sm text-muted-foreground">
          {t('historySessionCsvEmpty', {
            defaultValue:
              'Drop a Strong or Hevy workout export. No account. Confirm before it writes.',
          })}
        </p>
      )}
      {apply?.kind === 'already' ? (
        <p className="text-sm text-muted-foreground" data-testid="session-history-csv-already">
          {t('historySessionCsvAlready', {
            defaultValue: 'Those sessions are already in this diary. Nothing new to merge.',
          })}
        </p>
      ) : null}
      <Button
        type="button"
        variant="outline"
        className="w-full min-h-[44px] tap-target"
        data-testid="session-history-csv-confirm"
        disabled={!canMerge}
        onClick={requestMerge}
      >
        {t('csvImportConfirm', { defaultValue: 'Import' })}
      </Button>
      <Button
        type="button"
        variant="ghost"
        className="w-full min-h-[44px] tap-target"
        data-testid="session-history-csv-cancel"
        onClick={onCancel}
      >
        {t('historyImportCancel', { defaultValue: 'Cancel' })}
      </Button>
    </div>
  );
}