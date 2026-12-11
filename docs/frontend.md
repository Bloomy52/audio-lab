# Frontend structure

State lives in hooks, markup in components, placement in the layout files.

| Path | Contains |
| --- | --- |
| `src/components/layout/` | `StudioLayout` and `BatchLayout`: where each part goes, via named slots. `InspectorTabs` holds the studio's Loop / Effects / Output tabs |
| `src/components/studio/` | Studio panels. `LoopStudio.tsx` connects hooks to layout slots |
| `src/components/batch/` | Batch actions and queue rows |
| `src/components/waveform/` | Canvas interaction, drawing, zoom controls, canvas colors |
| `src/components/common/` | Pieces shared by both workspaces |
| `src/hooks/` | Player, loop bounds, loading, export and batch queue logic |
| `src/styles/` | `tokens` (default theme), `base`, `controls`, `layout`, `components`, `responsive`, `themes` |
| `src/theme/`, `src/hooks/useTheme.ts`, `src/hooks/useTools.ts` | Themes, optional tools, and the hooks that read and set them |

## Changing the UI layout

1. Rearrange slots in `components/layout/StudioLayout.tsx` or `BatchLayout.tsx`.
2. Adjust `styles/layout.css`, and `styles/responsive.css` for small screens.
3. Use the semantic tokens (`--color-surface`, `--color-muted` …), not raw
   colors, so every theme restyles the change.

Hooks should not need to change for a visual redesign.

The browser tests find elements by accessible name ("Export & convert audio",
"Loop start frame", "Studio audio file" and so on). Renaming a label means
updating `tests/browser/workflows.spec.ts`.

## Layout

At 960×600 and larger the app fills the window and the page does not scroll.
The studio has the track and waveform on the left with the transport below
them, and an inspector on the right: Loop / Effects / Output tabs above an
export dock that keeps status, progress, Cancel, Export and the result
together. The batch converter has files and the queue on the left and output
settings with the queue actions on the right. Smaller screens stack the same
parts in one scrolling column. Inactive inspector tabs stay mounted, so their
state survives switching.

Buttons come in three weights: default, `.primary` (one per workspace) and
`.quiet` (minor actions). Helper text uses `.hint`.

## Known bugs (not layout)

- Changing loop bounds stops playback and rewinds, because `useSourcePreview`
  calls `loadBuffer`. `AudioStudioPlayer.setLoopPoints` can update bounds live.
- The result preview is hidden or shown based on the current output format, not
  the format of the rendered file (`showPreview` in `LoopStudio.tsx`).
- Clearing the bitrate or target size field turns it into `0`.
- Nothing warns before a refresh or tab close discards the session, or stops a
  file dropped outside the dropzone from replacing the page.

## Themes

Five themes: Refined (default), Sampler, Instrument, Console and Loop. The
active one is the `data-theme` attribute on `<html>`. `public/theme-init.js`
sets it from `localStorage` before the app loads, so there is no flash of the
default theme, and `useTheme` keeps React in step (including changes made in
another tab). The picker is `components/ThemePicker.tsx`.

- `styles/tokens.css` holds the default token values. Each theme in
  `styles/themes.css` sets the same list, then adds its signature look with
  rules that only restyle existing markup.
- The waveform canvas reads `--color-wave-*`, `--color-loop-*`,
  `--color-playhead` and `--font-ui` at draw time
  (`components/waveform/theme.ts`) and redraws when the theme or a font
  changes.
- Fonts are self-hosted in `src/assets/fonts/` under the SIL Open Font
  License; their notices are in Part 3 of `THIRD_PARTY_LICENSES.txt` (keep the
  root and `public/` copies identical). A font downloads only when its theme
  is active.
- Adding a theme: add it to `theme/themes.ts`, add a `[data-theme]` block
  with the full token list to `themes.css`, and add its canvas colour to the
  theme test in `tests/browser/workflows.spec.ts`. Every text/background
  pair needs a contrast of at least 4.5:1; the test runs axe in each theme.

## Tools

Tools are optional features any theme can turn on (`theme/tools.ts`). Each
theme lists the tools it turns on by default (`THEMES[].tools`); a person's
own choice, made in the picker's Tools section, overrides that default and is
kept across themes until they press "Use theme defaults". Read a tool's state
with `useToolEnabled(id)`.

- **Frame ruler** (on by default in Instrument): the waveform's time band
  becomes a ruler with seconds and frame numbers. Ticks always land on whole
  frames; steps are round in seconds when that is a whole number of frames,
  otherwise round in frames (`components/waveform/ruler.ts`, unit-tested in
  `tests/ruler.test.mjs`). The canvas has `data-frame-ruler="on|off"`.
- **Level meter** (on by default in Console): a segmented peak meter per
  channel in the transport while audio plays. It measures the source before
  the monitor volume, through analysers the player creates on first use
  (`AudioStudioPlayer.enableMetering` / `getLevels`). Scale and ballistics
  are in `components/studio/meter.ts`: -48 to 0 dBFS in 2 dB segments, amber
  from -12 dB, red from -3 dB, instant rise, 24 dB/s fall, 1 s peak hold.
  The canvas has `data-peak-db` with the current level.
- **Loop preview** (on by default in Loop): a panel under the waveform with
  the loop drawn three times back to back (joins marked) and the 12 ms
  either side of the join at sample level. Below them, "Step at the join"
  (the jump from the loop's last frame to its first) and "Largest step
  nearby" (the biggest sample-to-sample change around it): a join that steps
  no more than the audio nearby is seamless, a much larger step is heard as a
  click. It shows the loop as marked, without the export crossfade.
  Measurements are in `components/studio/loopJoin.ts`; both views share the
  waveform's envelope cache (`bufferEnvelopes`).
- **Queue on screen** (on by default in Sampler): the batch queue drawn on
  the theme's waveform display colours (adds `.queue-screen`).

Themes also choose how the waveform is drawn, with two CSS properties read
at draw time: `--wave-style` (`fill` or `bars`; Sampler uses bars) and
`--wave-handle` (`tab`, `flag` for Sampler, `caliper` for Instrument). The
canvas has `data-handles` with the active handle style.
