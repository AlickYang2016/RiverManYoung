import { describe, expect, test } from "bun:test";
import { createImpactGate, createVoicePool, DEBOUNCE, impactLevel, MATERIALS, MAX_VOICES, OVERRIDE_RATIO, type VoiceHandle } from "./gate";

const NOT_FINITE = [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];

type Voice = VoiceHandle & { stops: number[] };
const voice = (level: number, start = 0, end = start + 1): Voice => {
  const stops: number[] = [];
  return { level, start, end, stops, stop: (at) => void stops.push(at) };
};

describe("impact gate: invalid times and speeds", () => {
  test("a contact without a finite time is silent", () => {
    for (const now of NOT_FINITE) expect(createImpactGate().admit("paper", 1, now)).toBe(0);
  });

  test("a bad time does not open a window that is still closed", () => {
    for (const now of NOT_FINITE) {
      const g = createImpactGate();
      expect(g.admit("paper", 1, 10)).toBeGreaterThan(0);
      expect(g.admit("paper", 1, now)).toBe(0);
      expect(g.admit("paper", 1, 10.01)).toBe(0);
    }
  });

  test("a bad time does not block the contacts after it", () => {
    for (const now of NOT_FINITE) {
      const g = createImpactGate();
      g.admit("metal", 1, now);
      expect(g.admit("metal", 1, 5)).toBe(impactLevel(1));
      expect(g.admit("metal", 1, 5 + DEBOUNCE.metal + 0.001)).toBe(impactLevel(1));
    }
  });

  test("an unbounded speed is debounced like any other", () => {
    const g = createImpactGate();
    expect(g.admit("card", Number.POSITIVE_INFINITY, 0)).toBe(1);
    expect(g.admit("card", Number.POSITIVE_INFINITY, 0.01)).toBe(0);
    expect(g.admit("card", 2.4, 0.02)).toBe(0);
    expect(g.admit("card", Number.POSITIVE_INFINITY, DEBOUNCE.card + 0.001)).toBe(1);
  });

  test("an invalid or silent speed neither sounds nor arms the window", () => {
    for (const speed of [Number.NaN, Number.NEGATIVE_INFINITY, -1, 0]) {
      const g = createImpactGate();
      expect(g.admit("vinyl", speed, 0)).toBe(0);
      expect(g.admit("vinyl", 0.5, 0.001)).toBe(impactLevel(0.5));
    }
  });

  test("contacts at the same instant: one per material, unless the second is a much harder hit", () => {
    const g = createImpactGate();
    for (const m of MATERIALS) {
      expect(g.admit(m, 0.5, 1)).toBe(impactLevel(0.5));
      expect(g.admit(m, 0.5, 1)).toBe(0);
      expect(g.admit(m, 0.5 * OVERRIDE_RATIO, 1)).toBe(impactLevel(0.5 * OVERRIDE_RATIO));
    }
  });
});

describe("voice pool: capacity", () => {
  test("no slots: every voice is dropped, UI sounds too, without throwing", () => {
    for (const max of [0, -1, 0.5, Number.NaN, Number.NEGATIVE_INFINITY]) {
      const p = createVoicePool(max);
      const v = voice(1);
      expect(p.claim(v, 0)).toBe(false);
      expect(p.claim(v, 0, true)).toBe(false);
      expect(v.stops).toEqual([]);
      expect(p.active(0)).toBe(0);
    }
  });

  test("a fractional cap is rounded down", () => {
    const p = createVoicePool(2.5);
    expect(p.claim(voice(0.5), 0)).toBe(true);
    expect(p.claim(voice(0.5), 0)).toBe(true);
    expect(p.claim(voice(0.5), 0)).toBe(false);
    expect(p.active(0)).toBe(2);
  });

  test("the default cap and an unlimited pool are as before", () => {
    const capped = createVoicePool();
    const open = createVoicePool(Number.POSITIVE_INFINITY);
    for (let i = 0; i < MAX_VOICES + 4; i++) {
      expect(capped.claim(voice(0.5), 0)).toBe(i < MAX_VOICES);
      expect(open.claim(voice(0.5), 0)).toBe(true);
    }
    expect(capped.active(0)).toBe(MAX_VOICES);
    expect(open.active(0)).toBe(MAX_VOICES + 4);
  });

  test("one slot: a louder impact, then a UI sound, each replace the voice in it", () => {
    const p = createVoicePool(1);
    const a = voice(0.2, 0);
    const b = voice(0.8, 0.1);
    expect(p.claim(a, 0)).toBe(true);
    expect(p.claim(b, 0.1)).toBe(true);
    expect(a.stops).toEqual([0.1]);
    expect(p.claim(voice(0.01, 0.2), 0.2, true)).toBe(true);
    expect(b.stops).toEqual([0.2]);
    expect(p.active(0.2)).toBe(1);
  });
});

describe("voice pool: invalid times and voices", () => {
  test("a claim without a finite time is dropped and stops nothing", () => {
    for (const now of NOT_FINITE) {
      const p = createVoicePool(1);
      const held = voice(0.1);
      p.claim(held, 0);
      expect(p.claim(voice(1), now)).toBe(false);
      expect(p.claim(voice(1), now, true)).toBe(false);
      expect(held.stops).toEqual([]);
      expect(p.active(0)).toBe(1);
    }
  });

  test("asking at a bad time does not forget voices that still sound", () => {
    for (const now of NOT_FINITE) {
      const p = createVoicePool(2);
      p.claim(voice(0.5), 0);
      p.claim(voice(0.5), 0);
      expect(p.active(now)).toBe(2);
      expect(p.active(0.5)).toBe(2);
    }
  });

  test("a voice with an unusable level, start or end never takes a slot", () => {
    const bad = [voice(Number.NaN), voice(Number.POSITIVE_INFINITY), voice(1, Number.NaN, 1), voice(1, Number.POSITIVE_INFINITY), voice(1, 0, Number.NaN)];
    for (const v of bad) {
      for (const force of [false, true]) {
        const p = createVoicePool(1);
        expect(p.claim(v, 0, force)).toBe(false);
        expect(p.active(0)).toBe(0);
        const held = voice(0.5);
        p.claim(held, 0);
        expect(p.claim(v, 0, force)).toBe(false);
        expect(held.stops).toEqual([]);
      }
    }
  });

  test("a looping voice (end Infinity) is held until it is stolen", () => {
    const p = createVoicePool(1);
    const loop = voice(0.2, 0, Number.POSITIVE_INFINITY);
    expect(p.claim(loop, 0)).toBe(true);
    expect(p.active(1e6)).toBe(1);
    expect(p.claim(voice(0.3, 1e6), 1e6)).toBe(true);
    expect(loop.stops).toEqual([1e6]);
  });
});

describe("voice pool: expiry and ties", () => {
  test("voices ending at the same time all free their slots at that time, unstopped", () => {
    const p = createVoicePool(3);
    const vs = [voice(1, 0, 0.5), voice(1, 0.1, 0.5), voice(1, 0.2, 0.5)];
    for (const v of vs) p.claim(v, v.start);
    expect(p.active(0.499)).toBe(3);
    // the quietest newcomer gets in at the very moment they end: there is nothing to steal
    expect(p.claim(voice(0.01, 0.5), 0.5)).toBe(true);
    expect(p.active(0.5)).toBe(1);
    expect(vs.every((v) => v.stops.length === 0)).toBe(true);
  });

  test("equal level and start: the first claimed goes first, for impacts and for UI sounds", () => {
    for (const force of [false, true]) {
      const p = createVoicePool(3);
      const vs = [voice(0.5), voice(0.5), voice(0.5)];
      for (const v of vs) p.claim(v, 0);
      expect(p.claim(voice(0.9, 0.1), 0.1, force)).toBe(true);
      expect(vs.map((v) => v.stops)).toEqual([[0.1], [], []]);
      expect(p.claim(voice(0.9, 0.2), 0.2, force)).toBe(true);
      expect(vs.map((v) => v.stops)).toEqual([[0.1], [0.2], []]);
    }
  });

  test("a silent voice never steals, and is the first to be stolen", () => {
    const p = createVoicePool(2);
    const silent = voice(0, 0.1);
    const loud = voice(0.5, 0);
    p.claim(loud, 0);
    p.claim(silent, 0.1);
    expect(p.claim(voice(0, 0.2), 0.2)).toBe(false);
    expect(p.claim(voice(0.1, 0.2), 0.2)).toBe(true);
    expect(silent.stops).toEqual([0.2]);
    expect(loud.stops).toEqual([]);
  });
});

describe("voice pool: a stop that fails", () => {
  test("the newcomer still plays, and the failed voice is not picked again", () => {
    for (const force of [false, true]) {
      const p = createVoicePool(2);
      let tries = 0;
      const broken: VoiceHandle = {
        level: 0.1,
        start: 0,
        end: 10,
        stop() {
          tries++;
          throw new Error("already stopped");
        },
      };
      const other = voice(0.5, 0.1, 10);
      p.claim(broken, 0);
      p.claim(other, 0.1);
      expect(p.claim(voice(0.9, 0.2, 10), 0.2, force)).toBe(true);
      expect(tries).toBe(1);
      expect(p.active(0.2)).toBe(2);
      expect(p.claim(voice(0.9, 0.3, 10), 0.3, force)).toBe(true);
      expect(tries).toBe(1);
      expect(other.stops).toEqual([0.3]);
      expect(p.active(0.3)).toBe(2);
    }
  });

  test("a cleared pool takes a full set of voices again", () => {
    const p = createVoicePool(2);
    p.claim(voice(1), 0);
    p.claim(voice(1), 0);
    p.clear();
    expect(p.claim(voice(0.1), 0)).toBe(true);
    expect(p.claim(voice(0.1), 0)).toBe(true);
    expect(p.claim(voice(0.1), 0)).toBe(false);
  });
});

test("expired arrivals never steal a playing voice", () => {
  const pool = createVoicePool(1);
  const old = voice(0.1, 0, 5);
  expect(pool.claim(old, 0)).toBe(true);
  for (const ended of [voice(1, 0, 1), voice(1, 0, -Infinity), voice(1, 3, 2)]) {
    expect(pool.claim(ended, 1, true)).toBe(false);
  }
  expect(pool.active(1)).toBe(1);
  expect(old.stops).toEqual([]);
});
