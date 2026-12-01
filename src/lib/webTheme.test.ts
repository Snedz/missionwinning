import assert from 'node:assert/strict';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { STORAGE_KEYS } from './storage/keys';
import { isWebThemePreviewEnabled, resolveWebTheme, webThemeBootstrap } from './webTheme';

test('the web theme preview only enables on an explicit true', () => {
  assert.equal(isWebThemePreviewEnabled({}), false);
  assert.equal(isWebThemePreviewEnabled({ WEB_THEME_PREVIEW: 'false' }), false);
  assert.equal(isWebThemePreviewEnabled({ WEB_THEME_PREVIEW: 'true' }), true);
});

test('the inline bootstrap agrees with runtime theme resolution without hydration', () => {
  for (const preference of [null, 'invalid', 'system', 'light', 'dark']) {
    for (const systemDark of [false, true]) {
      const dataset: Record<string, string> = {};
      runInNewContext(webThemeBootstrap, {
        document: { documentElement: { dataset } },
        window: {
          matchMedia(query: string) {
            assert.equal(query, '(prefers-color-scheme: dark)');
            return { matches: systemDark };
          },
          localStorage: {
            getItem(key: string) {
              assert.equal(key, STORAGE_KEYS.webTheme);
              return preference;
            },
          },
        },
      });
      const expected = preference === 'light' || preference === 'dark' ? preference : systemDark ? 'dark' : 'light';
      assert.equal(dataset.webTheme, expected);
      assert.equal(resolveWebTheme(preference, systemDark), expected);
    }
  }
});

test('first paint follows the OS even when browser storage is blocked', () => {
  const dataset: Record<string, string> = {};
  runInNewContext(webThemeBootstrap, {
    document: { documentElement: { dataset } },
    window: {
      matchMedia: () => ({ matches: true }),
      get localStorage() { throw new Error('Storage disabled'); },
    },
  });
  assert.equal(dataset.webTheme, 'dark');
});
