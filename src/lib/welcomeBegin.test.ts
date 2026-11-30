import { describe, it, afterEach, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'path';
import { runWelcomeBegin, welcomeBeginDestination } from './welcomeBegin.ts';
import { isIDayComplete } from './missionJourney.ts';
import { __resetForTests } from './storage/safeStorage.ts';

const root = path.join(import.meta.dirname, '..', '..');
const read = (p: string) => readFileSync(path.join(root, p), 'utf8');

describe('welcomeBegin', () => {
  const hadWindow = typeof globalThis.window !== 'undefined';
  let assignCalls: string[] = [];
  let softNavigateCalls: string[] = [];
  let restoreAssign: (() => void) | null = null;

  beforeEach(() => {
    __resetForTests();
    assignCalls = [];
    softNavigateCalls = [];
    if (!hadWindow) {
      (globalThis as unknown as { window: unknown }).window = Object.assign(
        Object.create(globalThis),
        {
          dispatchEvent: () => true,
          addEventListener: () => {},
          removeEventListener: () => {},
          location: {
            assign: (url: string) => {
              assignCalls.push(url);
            },
          },
        }
      );
    } else {
      const prev = window.location.assign.bind(window.location);
      window.location.assign = (url: string | URL) => {
        assignCalls.push(typeof url === 'string' ? url : url.toString());
      };
      restoreAssign = () => {
        window.location.assign = prev;
      };
    }
    const map = new Map<string, string>();
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        get length() {
          return map.size;
        },
        key: (i: number) => [...map.keys()][i] ?? null,
        getItem: (k: string) => map.get(k) ?? null,
        setItem: (k: string, v: string) => void map.set(k, v),
        removeItem: (k: string) => void map.delete(k),
        clear: () => map.clear(),
      } as Storage,
    });
    process.env.NEXT_PUBLIC_PRIVATE_GATE = 'true';
  });

  afterEach(() => {
    restoreAssign?.();
    restoreAssign = null;
    if (!hadWindow) delete (globalThis as unknown as { window?: unknown }).window;
    delete process.env.NEXT_PUBLIC_PRIVATE_GATE;
  });

  it('cold destination is Train while gated', () => {
    assert.equal(welcomeBeginDestination({ isEdit: false, hasLoggedWork: false }), '/active');
  });

  it('runWelcomeBegin marks I-Day complete and hard-navigates to /active', () => {
    runWelcomeBegin({
      isEdit: false,
      profile: { experience: 'beginner', equipment: 'bodyweight', primaryGoal: 'strength' },
      softNavigate: (path) => {
        softNavigateCalls.push(path);
      },
    });
    assert.equal(isIDayComplete(), true);
    assert.deepEqual(assignCalls, ['/active']);
    assert.deepEqual(softNavigateCalls, []);
  });

  it('runWelcomeBegin soft-navigates when persistence fails', () => {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        get length() {
          return 0;
        },
        key: () => null,
        getItem: () => null,
        setItem: () => {
          throw new DOMException('denied', 'SecurityError');
        },
        removeItem: () => {},
        clear: () => {},
      } as Storage,
    });

    runWelcomeBegin({
      isEdit: false,
      profile: { experience: 'beginner', equipment: 'bodyweight', primaryGoal: 'strength' },
      softNavigate: (path) => {
        softNavigateCalls.push(path);
      },
    });
    assert.equal(isIDayComplete(), true);
    assert.deepEqual(softNavigateCalls, ['/active']);
    assert.deepEqual(assignCalls, []);
  });
});

describe('Welcome door wiring', () => {
  it('exposes a real /active href before hydration', () => {
    const src = read('src/page-components/WelcomePage.tsx');
    assert.match(src, /href=["']\/active["']/);
    assert.match(src, /runWelcomeBegin/);
    assert.match(src, /data-welcome-begin/);
    assert.doesNotMatch(src, /from ['"]@\/store\/workoutStore['"]/);
  });

  it('finish() still delegates destination through welcomeBeginDestination', () => {
    const src = read('src/page-components/WelcomePage.tsx');
    const finish = src.slice(src.indexOf('const finish ='), src.indexOf('const handleBegin'));
    assert.match(finish, /welcomeBeginDestination/);
    assert.match(finish, /activeSessionHasLoggedWorkFromStorage/);
    assert.match(finish, /navigateAfterPrivateGateUnlock/);
  });
});