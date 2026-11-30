'use client';

import type { CsvImportDateRange, CsvImportExerciseMatchStats, CsvImportSourceLabel } from '@/lib/workout/csvImportPreviewMeta';
import { useTranslation } from 'react-i18next';

type Props = {
  sourceLabel: CsvImportSourceLabel;
  workoutCount: number;
  setCount: number;
  dateRange: CsvImportDateRange;
  exerciseStats: CsvImportExerciseMatchStats;
  skippedRows: number;
  duplicates: number;
};

export function WorkoutCsvImportPreview({
  sourceLabel,
  workoutCount,
  setCount,
  dateRange,
  exerciseStats,
  skippedRows,
  duplicates,
}: Props) {
  const { t } = useTranslation();

  return (
    <div className="space-y-2" data-csv-import-preview-meta="">
      <p className="text-sm text-muted-foreground">
        {t('csvImportPreviewSource', {
          defaultValue: 'Detected: {{source}}',
          source: sourceLabel,
        })}
      </p>
      <p className="text-sm text-muted-foreground">
        {t('csvImportPreviewSummary', {
          defaultValue: '{{workouts}} workouts · {{sets}} sets',
          workouts: workoutCount,
          sets: setCount,
        })}
      </p>
      {dateRange ? (
        <p className="text-sm text-muted-foreground">
          {t('csvImportPreviewDateRange', {
            defaultValue: '{{from}} → {{to}}',
            from: dateRange.from,
            to: dateRange.to,
          })}
        </p>
      ) : null}
      <p className="text-sm text-muted-foreground">
        {t('csvImportPreviewExercises', {
          defaultValue: '{{matched}} matched · {{custom}} custom names',
          matched: exerciseStats.matched,
          custom: exerciseStats.custom,
        })}
      </p>
      {skippedRows > 0 ? (
        <p className="text-sm text-muted-foreground" data-csv-import-skipped="">
          {t('csvImportPreviewSkipped', {
            defaultValue: '{{count}} rows skipped',
            count: skippedRows,
          })}
        </p>
      ) : null}
      {duplicates > 0 ? (
        <p className="text-sm text-muted-foreground">
          {t('csvImportPreviewAlready', {
            defaultValue: '{{count}} already here',
            count: duplicates,
          })}
        </p>
      ) : null}
    </div>
  );
}