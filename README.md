# Alexis Yang — Folio

The folio edition of [alexisyang.com](https://alexisyang.com): a business card, résumé, ticket, polaroid and note in a clear pouch, a card album of the places so far, and a postcard album, in English, French and Chinese. Built on [sasshi](https://github.com/qzz0518/sasshi) by qzz0518 (AGPL-3.0); the content in `profile/` and the photos in `public/photos/` are mine (all rights reserved). Integration notes: [FOLIO.md](FOLIO.md).

The rest of this page documents sasshi, the project underneath: how to use it, run it and test it.

---

# sasshi

English · [简体中文](README.zh-CN.md)

**A shelf of physical booklets for your personal page.** Open a ring binder of cards, leaf through a postcard album, or open a folder and pick your things out of a clear zip pouch — business card, résumé, a ticket, a polaroid, a short note — all under real-time physics, on a pale desk in the morning light.

> **sasshi** (冊子) is Japanese for a booklet. Demo: [sasshi.zezn.dev](https://sasshi.zezn.dev). Spun out of the 3D album in [CardArt](https://cardart.cc); early days, expect changes.

**Contents:** [Booklets](#booklets) · [Quick start](#quick-start) · [Make it yours](#make-it-yours) · [Languages](#languages) · [How it works](#how-it-works) · [Testing](#testing) · [Limits](#limits) · [Third-party notices](#third-party-notices) · [License](#license)

## Booklets

| | What it is | Inside |
|---|---|---|
| **Cards** | Ring binder with clear PVC sleeves, 2×4 per side | Card-size pieces |
| **Postcards** | Ring binder with A6 sleeves, 2×3 per side | Postcards — the picture through the front film, the message side through the back |
| **Résumé folio** | Clamshell folder with a clear zip pouch | Your business card (opens), résumé (real paper, pages turn), a ticket and a polaroid that turn over, and a 一筆箋 note |

Drag to turn pages, drag the desk to tilt the folder, shake your phone, pick things up and fling them, click to read more; on a computer, scroll to bring the résumé closer. Every booklet has an accessible text fallback built from the same data.

## Quick start

You need [Bun](https://bun.sh).

```bash
bun install
bun run dev      # http://127.0.0.1:5188
```

| Command | What it does |
|---|---|
| `bun run dev` | Development server |
| `bun run build` | Builds the site into `dist` |
| `bun run preview` | Serves the built site locally |
| `bun run typecheck` | Checks the types, including your profile against the schema |
| `bun run test` | Runs the unit tests in `src` |
| `bun run seal` | Cuts the name seal for the bookplate |
| `bun run fonts` | Runs the font subsetting script (needs Python 3) |

One set of files drives three views of the page:

| URL | View |
|---|---|
| `/` | The 3D booklets |
| `?view=text` | The accessible text version |
| `?view=json` | The machine-readable view |

## Make it yours

1. **Use this template** (the green button at the top of the repository), or fork it.
2. **Write your profile** in `profile/`. `en.ts` is the demo persona: name, links, the résumé, the things in the pouch, the cards and the postcards; every field is typed and explained in [`src/profile/schema.ts`](src/profile/schema.ts). `zh.ts` is the same persona in Chinese: rewrite it, or delete it and its line in `profile/index.ts` for a page in one language. Then run `bun run seal` to cut your name seal in small seal script (小篆) for the bookplate; a name with no seal form keeps a seal set in the serif.
3. **Add your pictures** to `public/photos/` and point to them as `photos/…` (no leading slash). Delete the demo photos and their entries in `CREDITS.md` and `manifest.json`.
4. **Set `source`** to your repository's URL. The page's footer links to it, which is how a public deployment meets the AGPL (see [License](#license)).
5. **Publish.** On GitHub Pages: Settings → Pages → Source: **GitHub Actions**; from then on every push to `main` builds and deploys the site (`.github/workflows/pages.yml`) to `https://<you>.github.io/<repo>/`. Anywhere else (Cloudflare, Netlify, Vercel, your own server): build command `bun run build`, output directory `dist`. Every path is relative, so the site works at a domain's root or under a sub-path.

The page's title, description and link preview are made from your profile when the site is built; nothing in `src/` needs to change.

Everything in your profile is published with the page, in the text and JSON views too: leave out any contact detail you do not want public.

Working with an AI? [`prompts/`](prompts/README.md) has ready-made prompts: to make the page yours (the profile and résumé, the things in the pouch, the albums, the photos, a Chinese edition, the style to write in), and to build or extend the project itself (the art direction, the 3D album, the pouch, the paper, the light, the sound, a new booklet, the quality bar).

## Languages

Write your profile once per language and list them in `profile/index.ts`; the page then shows a small 「English · 中文」 switch (at the foot of the words column on a desk, beside your name on a phone) and changes language in place — no reload, the booklet on the desk stays, the print on the booklets follows. The demo carries English and Simplified Chinese:

```ts
// profile/index.ts: one Profile per language; every language but the primary loads only when a visitor picks it
import type { Folio } from "../src/profile/folio";
import { profile } from "./en";

export const folio: Folio = {
  primary: "en",
  profiles: { en: profile, zh: () => import("./zh").then((m) => m.profileZh) },
};
```

- The languages describe the same things: the same pouch items (ids and kinds, in order), the same album cards and postcards (ids, colours, pictures); only the words differ (`shapeDiff(a, b)` lists what does not match).
- Which language a visitor sees first: `?lang=zh` in the URL (links to the page keep it; the older `?sample=zh` still works), else the language they picked last time, else `primary` (the browser's language is not consulted). One language only: list a single profile and no switch is shown.
- Set `lang` to the language a profile is written in: `"zh-CN"` gives the page Chinese chrome and sets Chinese in Noto Serif SC / Noto Sans SC / LXGW WenKai, so no sentence mixes glyph shapes; Latin always comes from the Japanese faces.

## How it works

```mermaid
flowchart TD
  subgraph content["Your content"]
    profile["profile/index.ts<br/>one profile per language"]
    photos["public/photos/"]
  end

  schema["src/profile/schema.ts<br/>types of every field"]
  app["src/app<br/>words column, detail views, chrome"]
  fonts["src/fonts<br/>which face sets a string"]
  textjson["Text and JSON views<br/>?view=text, ?view=json"]

  viewport["Window size, safe areas"]
  layout["src/app/layout.ts<br/>frameOf, held, lightFade"]
  css["CSS custom properties<br/>on the html element"]

  subgraph engines["3D booklets"]
    book["src/book<br/>ring binders"]
    bag["src/bag<br/>pouch physics"]
    paper["src/paper<br/>résumé, business card"]
  end

  subgraph sound["src/sound"]
    gate["gate.ts: createImpactGate<br/>speed to level, debounce"]
    pool["gate.ts: createVoicePool<br/>at most 6 voices"]
    kit["createSoundKit<br/>Web Audio playback"]
  end
  ui["UI sounds"]
  samples["public/sounds/"]

  schema -. "type-checks" .-> profile
  profile --> app
  photos --> engines
  app --> textjson
  app --> engines
  fonts --> app
  viewport --> layout
  layout --> css
  css --> app
  layout -- "camera insets, light mask" --> book
  layout -- "held object's rectangle" --> paper
  bag -- "contact material and speed" --> gate
  gate -- "level above 0" --> pool
  ui -- "force" --> pool
  pool -- "voice admitted" --> kit
  samples --> kit
```

- `src/book` — the ring-binder engine: clear sleeve pages are chains of rigid panels with soft heat-sealed hinges, integrated at 480 Hz; the frosted cover is a screen-space blur pass. Layouts (`idCard2x4` and `postcard2x3` on the demo's tall pages; `idCard2x3`, `postcard2x2`) and content sources are pluggable.
- `src/bag` — the pouch: a 2D rigid-body world (planck.js, continuous collision, three depth layers, hand-written Coulomb friction) driven by the apparent acceleration of the folder in 3D; procedural objects rendered with three.js.
- `src/paper` — the paper viewer: résumé pages and the folding business card, bent along the same physics chains.
- `src/app` — the page: the words column (name, bio, booklets, colophon), the still desk under the canvas (the window's shadows on it and on the booklet are the engine's), the hands row and its printed-word controls, the detail views, the text and JSON views, English and Chinese chrome.
- `src/app/layout.ts` — the page's grid: turns the window's size into the words column, the book's box, the camera insets and the light's mask, so the CSS and the 3D engine agree.
- `src/sound/gate.ts` — which sounds play: a contact's speed becomes a level, a resting contact is debounced per material, and the number of voices is capped. It has no Web Audio or DOM in it, so it is tested with a fake clock.
- `src/fonts` — which face sets a string: Latin from the Japanese faces, Han by language, every CJK slice loaded only when a string needs it.

No third-party models or textures. The demo photographs are Unsplash-licensed; see [public/photos/CREDITS.md](public/photos/CREDITS.md).

## Testing

```bash
bun run typecheck
bun run test
```

To run only the sound and layout tests:

```bash
bun test src/sound/gate.test.ts src/sound/gate.edge.test.ts
bun test src/app/layout.test.ts src/app/layout.edge.test.ts
```

These four files need no browser, network, audio device or API key. They cover the decisions (levels, debounce, voice stealing, rectangles, breakpoints), not how the page looks or sounds: check that in a browser, on a phone held both ways as well as on a desk.

## Limits

**Layout.** The class is picked from the window's size in CSS pixels, the first match in this order:

| Class | Window | Structure |
|---|---|---|
| `l` | height ≤ 500 and wider than tall | Phone held sideways: a narrow words column, the book beside it |
| `p` | width ≤ 600 | Phone: header, book at full width, bottom row |
| `t` | width 601–960 | Tablet or narrow window: the phone's structure with wider margins |
| `s` | width 961–1359 | Desk: words column, book beside it |
| `d` | width ≥ 1360 | Large desk; wider than 2.1 : 1, the composition is centred |

**Sound.**

- At most 6 voices sound at once. When all are taken, an impact replaces the quietest voice only if it is louder; a UI sound replaces the oldest.
- Contacts slower than 0.15 m/s are silent. A material sounds again after 60–90 ms, or sooner for a hit at least twice as fast.
- `createVoicePool(0)` is a pool that plays nothing, UI sounds included. Fractional caps are rounded down; negative and `NaN` caps count as 0.
- A contact or claim made at a clock time that is not finite is dropped and leaves the state as it was; so is a voice with an unusable level, start or end (an end of `Infinity` is allowed: a loop). A voice whose `stop` throws still gives up its slot.
- `clear()` on the voice pool only forgets its voices; it does not call their `stop`.

## Third-party notices

- Fonts, all under the SIL Open Font License 1.1, via Fontsource unless noted: [Shippori Mincho](https://github.com/fontdasu/ShipporiMincho), [Zen Kaku Gothic New](https://github.com/googlefonts/zen-kakugothic), [Klee One](https://github.com/fontworks-fonts/Klee), [Noto Serif SC](https://github.com/notofonts/noto-cjk) and [Noto Sans SC](https://github.com/notofonts/noto-cjk); [LXGW WenKai](https://github.com/lxgw/LxgwWenKai) via `lxgw-wenkai-webfont`.
- The bookplate's seal glyphs in `profile/seal.ts` come from [Kaiyuan Small Seal](https://github.com/frankslin/kaiyuan-small-seal-font) (開元小篆), traced from public-domain editions of the 說文解字, under the SIL Open Font License 1.1 ([`profile/seal-OFL.txt`](profile/seal-OFL.txt)), not the AGPL; `bun run seal` looks them up with [OpenCC](https://github.com/BYVoid/OpenCC)'s seal dictionaries (Apache-2.0).
- Demo photos in `public/photos/` (Japan: postcards and the polaroid) are used under the [Unsplash License](https://unsplash.com/license) and are not covered by the AGPL; photographers and sources are listed in [CREDITS.md](public/photos/CREDITS.md). Replace them with your own.
- Sound effects and the room's ambience (a breeze in the leaves, a distant bird now and then; `createSoundKit({ ambient: false })` turns it off) in `public/sounds/` were generated with the [ElevenLabs](https://elevenlabs.io) Sound Effects API and processed by `scripts/sounds/` (`ambient.ts` for the ambience); regenerate them with your own `ELEVENLABS_API_KEY`, and never commit the key.

## License

Copyright © 2026 qzz0518. [GNU AGPL-3.0](LICENSE).

- Use it for any site — your personal page, a job-hunting résumé, a freelance portfolio, a company page. If you deploy a modified version, publish its source: a public fork plus the footer's Source link (set `source` in your profile) is enough.
- Building it into a closed-source product? A commercial license is available — get in touch via [cardart.cc](https://cardart.cc).
- Contributions are welcome under the [CLA](CLA.md) (see [CONTRIBUTING](CONTRIBUTING.md)).

The AGPL does not cover the personal content of this edition (`profile/` and `public/photos/`, see the top of this page) or the third-party material listed above.
