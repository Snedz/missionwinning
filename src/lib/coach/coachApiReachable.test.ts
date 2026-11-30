/**
 * Scout P1-1 — free logger must not hit gated coach APIs from Train.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { isCoachApiGateProbeRequired } from './coachApiReachable';

const root = path.join(import.meta.dirname, '..', '..', '..');
const read = (rel: string) => readFileSync(path.join(root, rel), 'utf8');

describe('Train surfaces wire coachApiReachable before fetch', () => {
  it('session-trainer effect is gated', () => {
    const card = read('src/components/coach/SessionTrainerCard.tsx');
    assert.match(card, /useCoachApiReachable/);
    assert.match(card, /if \(!coachApiReachable/);
    assert.match(card, /\/api\/coach\/session-trainer/);
  });

  it('trainer-ask hides when the API is unreachable', () => {
    const ask = read('src/components/workout/SessionTrainerAsk.tsx');
    assert.match(ask, /useCoachApiReachable/);
    assert.match(ask, /if \(!coachApiReachable\) return null/);
    assert.match(ask, /if \(!coachApiReachable \|\| pending\) return/);
  });

  it('reachable hook reuses the gate cookie probe', () => {
    const hook = read('src/hooks/useCoachApiReachable.ts');
    assert.match(hook, /confirmPrivateGateCookie/);
    assert.doesNotMatch(hook, /\/api\/coach\/session-trainer/);
  });

  it('exports a gate probe flag for tests', () => {
    assert.equal(typeof isCoachApiGateProbeRequired(), 'boolean');
  });

  it('after-probe policy returns the cookie probe when the gate is on', () => {
    const policy = read('src/lib/coach/coachApiReachable.ts');
    assert.match(policy, /if \(!isClientPrivateGateEnabled\(\)\) return true/);
    assert.match(policy, /return cookieAccepted/);
  });
});