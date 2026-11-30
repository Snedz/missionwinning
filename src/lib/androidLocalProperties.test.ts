/**
 * Public Supabase settings are shared; laptop-only overrides stay debug-only.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const gradle = readFileSync(
  path.join(import.meta.dirname, '..', '..', 'apps/android/app/build.gradle.kts'),
  'utf8'
);

function blockAfter(marker: string): string {
  const start = gradle.indexOf(marker);
  assert.notEqual(start, -1, marker);
  const open = gradle.indexOf('{', start);
  let depth = 0;
  for (let i = open; i < gradle.length; i++) {
    const ch = gradle[i];
    if (ch === '{') depth += 1;
    else if (ch === '}') {
      depth -= 1;
      if (depth === 0) {
        return gradle
          .slice(open, i + 1)
          .replace(/\/\*[\s\S]*?\*\//g, '')
          .replace(/^[ \t]*\/\/.*$/gm, '');
      }
    }
  }
  throw new Error(`unbalanced block after ${marker}`);
}

test('only debug may override the API host, private gate cookie or Sentry DSN', () => {
  const defaults = blockAfter('defaultConfig {');
  const release = blockAfter('release {');
  const debug = blockAfter('debug {');

  assert.doesNotMatch(defaults, /local\.properties/);
  assert.doesNotMatch(defaults, /getProperty\(/);
  assert.match(defaults, /https:\/\/www\.missionwinning\.com/);
  assert.match(defaults, /PRIVATE_ACCESS_COOKIE", "\\"/);
  assert.match(defaults, /SENTRY_DSN", "\\"/);

  assert.doesNotMatch(release, /local\.properties/);
  assert.doesNotMatch(release, /localProps/);
  assert.doesNotMatch(release, /mw\.apiBaseUrl/);
  assert.doesNotMatch(release, /mw\.privateAccessCookie/);
  assert.doesNotMatch(release, /mw\.sentryDsn/);

  assert.match(gradle, /file\("local\.properties"\)/);
  assert.match(debug, /mw\.apiBaseUrl/);
  assert.match(debug, /mw\.privateAccessCookie/);
  assert.match(debug, /mw\.sentryDsn/);
  assert.match(debug, /SENTRY_DSN/);
});

test('debug and release inherit public Supabase configuration in source-priority order', () => {
  const defaults = blockAfter('defaultConfig {');
  assert.match(gradle, /localProps\.getProperty\(property\)[\s\S]*?\?: providers\.gradleProperty\(property\)[\s\S]*?\?: providers\.environmentVariable\(environment\)/);
  assert.match(gradle, /supabaseSetting\("mw\.supabaseUrl", "MW_SUPABASE_URL"\)/);
  assert.match(gradle, /supabaseSetting\("mw\.supabaseAnonKey", "MW_SUPABASE_ANON_KEY"\)/);
  assert.match(defaults, /"SUPABASE_URL", javaString\(supabaseUrl\)/);
  assert.match(defaults, /"SUPABASE_ANON_KEY", javaString\(supabaseAnonKey\)/);
  assert.match(gradle, /supabaseUrl\.isEmpty\(\) \|\| supabaseAnonKey\.isEmpty\(\)/);
  assert.match(gradle, /Android release will be guest-only/);
});
