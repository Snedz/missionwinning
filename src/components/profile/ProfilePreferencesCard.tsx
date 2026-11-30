'use client';

import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { ProfileLanguageSwitcher } from '@/components/profile/ProfileLanguageSwitcher';
import { useEffect, useState } from 'react';
import { readWebTheme, setWebTheme, type WebTheme } from '@/lib/webTheme';

function ProfileThemePreference() {
  const { t } = useTranslation();
  const [theme, setTheme] = useState<WebTheme>('system');
  useEffect(() => setTheme(readWebTheme()), []);
  return (
    <div className="house-card space-y-3">
      <label className="block text-2xl font-semibold leading-none tracking-tight" htmlFor="profile-theme">
        {t('appearanceTheme')}
      </label>
      <select
        className="house-field min-h-[44px]"
        id="profile-theme"
        value={theme}
        onChange={(event) => {
          const value = event.currentTarget.value as WebTheme;
          setWebTheme(value);
          setTheme(value);
        }}
      >
        <option value="system">{t('appearanceSystem')}</option>
        <option value="light">{t('appearanceLight')}</option>
        <option value="dark">{t('appearanceDark')}</option>
      </select>
    </div>
  );
}

type ProfilePreferencesCardProps = {
  themePreview: boolean;
  units: 'metric' | 'imperial';
  onSaveUnits: (units: 'metric' | 'imperial') => void;
  goals: string;
  onGoalsChange: (goals: string) => void;
  onSaveGoals: () => void;
};

export function ProfilePreferencesCard({
  themePreview,
  units,
  onSaveUnits,
  goals,
  onGoalsChange,
  onSaveGoals,
}: ProfilePreferencesCardProps) {
  const { t } = useTranslation();

  return (
    <>
      {themePreview && <ProfileThemePreference />}
      <div className="house-card space-y-3" data-testid="account-units-card">
        <h3 className="text-2xl font-semibold leading-none tracking-tight">
          {t('units', { defaultValue: 'Units' })}
        </h3>
        <div className="flex gap-2">
          <Button
            className="min-h-[44px] tap-target"
            variant={units === 'metric' ? 'selected' : 'outline'}
            onClick={() => onSaveUnits('metric')}
          >
            {t('metric', { defaultValue: 'Metric (kg, cm)' })}
          </Button>
          <Button
            className="min-h-[44px] tap-target"
            variant={units === 'imperial' ? 'selected' : 'outline'}
            onClick={() => onSaveUnits('imperial')}
          >
            {t('imperial', { defaultValue: 'Imperial (lbs, in)' })}
          </Button>
        </div>
        <p className="house-units-cite" data-testid="account-units-cite">
          {t('unitsAffectsHint', {
            defaultValue: 'Affects calculators and new logs. Default is metric.',
          })}
        </p>
      </div>

      <div className="house-card space-y-3" data-testid="account-language-card">
        <h3 className="text-2xl font-semibold leading-none tracking-tight">
          {t('language', { defaultValue: 'Language' })}
        </h3>
        <ProfileLanguageSwitcher />
        <p className="house-language-cite" data-testid="account-language-cite">
          {t('languageHint', {
            defaultValue: 'Switch the app language. Names stay in native form.',
          })}
        </p>
      </div>

      <div className="house-card space-y-3" data-testid="account-goals-card">
        <h3 className="text-2xl font-semibold leading-none tracking-tight">
          {t('trainingGoals', { defaultValue: 'Training goals' })}
        </h3>
        {/* The card title is not a label — axe is right, and a screen reader
            reading this field announced nothing at all. 2px rule while here;
            `border rounded` predates the rebrand. */}
        <label htmlFor="profile-goals" className="sr-only">
          {t('trainingGoals', { defaultValue: 'Training goals' })}
        </label>
        <textarea
          id="profile-goals"
          data-testid="account-goals-textarea"
          className="house-field w-full min-h-[88px]"
          value={goals}
          onChange={(e) => onGoalsChange(e.target.value)}
          rows={3}
        />
        <Button variant="outline" className="min-h-[44px] tap-target" onClick={onSaveGoals}>
          {t('saveGoals', { defaultValue: 'Save goals' })}
        </Button>
        <p className="house-goals-cite" data-testid="account-goals-cite">
          {t('trainingGoalsHint', {
            defaultValue: 'Used for program recommendations.',
          })}
        </p>
      </div>
    </>
  );
}
