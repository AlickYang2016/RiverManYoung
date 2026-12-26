import { describe, expect, test } from "bun:test";
import { classOf, frameOf, held, heldRect, lightFade, lightOf, sideBox, type LayoutClass } from "./layout";

/** Both sides of every breakpoint, and the smallest phones. */
const EDGES: readonly (readonly [number, number, LayoutClass])[] = [
  [1360, 501, "d"],
  [1360, 500, "l"],
  [1359, 501, "s"],
  [961, 501, "s"],
  [960, 501, "t"],
  [601, 501, "t"],
  [600, 501, "p"],
  [600, 500, "l"],
  [501, 500, "l"],
  [500, 500, "p"],
  [320, 480, "p"],
  [568, 320, "l"],
];

describe("breakpoints", () => {
  test("each class starts and ends on its own pixel; a square window is not sideways", () => {
    for (const [W, H, cls] of EDGES) {
      expect(classOf(W, H)).toBe(cls);
      expect(frameOf(W, H).cls).toBe(cls);
    }
  });

  test("at every edge the box has an area inside the window and is clear of the words", () => {
    for (const [W, H, cls] of EDGES) {
      const { box, words } = frameOf(W, H);
      expect(box.right).toBeGreaterThan(box.left);
      expect(box.bottom).toBeGreaterThan(box.top);
      expect(box.left).toBeGreaterThanOrEqual(0);
      expect(box.top).toBeGreaterThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(W);
      expect(box.bottom).toBeLessThanOrEqual(H);
      if (cls === "p" || cls === "t") expect(words.bottom).toBeLessThanOrEqual(box.top);
      else expect(words.right).toBeLessThan(box.left);
    }
  });

  test("960 → 961: from the stacked tablet to the words column", () => {
    const t = frameOf(960, 700);
    expect(t.box).toEqual({ left: 0, top: 220, right: 960, bottom: 588 });
    expect(t.insets).toEqual({ left: 0, right: 0, top: 220, bottom: 112 });
    const s = frameOf(961, 700);
    expect(s.words).toEqual({ left: 40, top: 40, right: 244, bottom: 660 });
    expect(s.box).toEqual({ left: 343, top: 40, right: 921, bottom: 596 });
    expect(s.wide).toEqual({ left: 284, right: 40, top: 16, bottom: 80, anchor: 480.5 });
    expect(lightOf(t).blur.patch).toBe(9);
    expect(lightOf(s).blur.patch).toBe(16);
  });

  test("1359 → 1360: the margin goes from 40 to 48", () => {
    expect(frameOf(1359, 800).m).toBe(40);
    const d = frameOf(1360, 800);
    expect(d.m).toBe(48);
    expect(d.x0).toBe(0);
    expect(d.box).toEqual({ left: 383, top: 48, right: 1312, bottom: 688 });
  });
});

describe("turning a phone", () => {
  const upright = { top: 47, right: 0, bottom: 34, left: 0 };
  const sideways = { top: 0, right: 47, bottom: 21, left: 47 };

  test("sideways: the column and the box stand clear of the notch on both sides", () => {
    const f = frameOf(844, 390, sideways);
    expect(f.words).toEqual({ left: 67, top: 16, right: 239, bottom: 374 });
    expect(f.box).toEqual({ left: 259, top: 8, right: 789, bottom: 382 });
    expect(f.insets).toEqual({ left: 259, right: 55, top: 8, bottom: 8 });
    expect(lightFade(f).left).toEqual({ from: 247, to: 307 });
  });

  test("there and back: the upright frame is the same as before", () => {
    const before = frameOf(390, 844, upright, true);
    expect(frameOf(844, 390, sideways, true).cls).toBe("l");
    expect(frameOf(390, 844, upright, true)).toEqual(before);
    expect(before.coarse).toBe(true);
    // a frame without safe areas is not touched by the ones with them
    expect(frameOf(390, 844).safe).toEqual({ top: 0, right: 0, bottom: 0, left: 0 });
  });

  test("sideways: the held stills and album things stay inside the box, on small phones too", () => {
    for (const [W, H] of [[844, 390], [568, 320]] as const) {
      const f = frameOf(W, H);
      for (const k of ["ticket", "polaroid", "note", "cards", "postcards"] as const) {
        const r = heldRect(f, k);
        expect(r.right).toBeGreaterThan(r.left);
        expect(r.left).toBeGreaterThanOrEqual(f.box.left);
        expect(r.right).toBeLessThanOrEqual(f.box.right);
        expect(r.top).toBeGreaterThanOrEqual(f.box.top);
        expect(r.bottom).toBeLessThanOrEqual(f.box.bottom);
      }
    }
  });
});

describe("tablet windows", () => {
  test("the detail view goes side by side only when wider than tall", () => {
    expect(sideBox(frameOf(800, 801))).toBeNull();
    expect(sideBox(frameOf(800, 800))).toBeNull();
    expect(sideBox(frameOf(801, 800))).toEqual({ left: 312, top: 32, right: 741, bottom: 708 });
    // a tablet turned past 960 is a desk, which has its own words column
    expect(frameOf(1112, 834).cls).toBe("s");
    expect(sideBox(frameOf(1112, 834))).toBeNull();
  });

  test("the safe areas move the header, the box and the light together", () => {
    const f = frameOf(834, 1112, { top: 24, right: 0, bottom: 20, left: 0 });
    expect(f.box).toEqual({ left: 0, top: 244, right: 834, bottom: 980 });
    expect(f.words.top).toBe(56);
    expect(lightFade(f).top).toEqual({ from: 224, to: 284 });
    expect(lightFade(f).bottom).toEqual({ from: 128, to: 160 });
  });
});

describe("the paper viewer's own measure (Rest)", () => {
  const f = frameOf(390, 844);
  const base = held(f, "card");
  const w = base.host.right - base.host.left;
  const h = base.host.bottom - base.host.top;
  const rest = { left: 20, top: 15, right: 320, bottom: 195, w, h };

  test("a measure of this host places the paper's top where the object belongs", () => {
    const r = held(f, "card", { rest });
    expect(r.obj.top).toBe(f.box.top + 24);
    expect(r.host.top).toBeCloseTo(f.box.top + 24 - 15, 5);
    expect(r.obj.left - r.host.left).toBeCloseTo(20, 5);
    expect(r.obj.right - r.obj.left).toBeCloseTo(300, 5);
    expect(r.obj.bottom - r.obj.top).toBeCloseTo(180, 5);
  });

  test("a measure left over from another host size, or for flat paper, is ignored", () => {
    expect(held(f, "card", { rest: { ...rest, w: w + 40 } })).toEqual(base);
    expect(held(f, "card", { rest: { ...rest, h: h - 40 } })).toEqual(base);
    expect(held(f, "card", { rest: null })).toEqual(base);
    expect(held(f, "card", { flat: true, rest })).toEqual(held(f, "card", { flat: true }));
  });
});
