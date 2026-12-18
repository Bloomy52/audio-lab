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
| `src/styles/` | `tokens` (colors), `base`, `controls`, `layout`, `components`, `responsive` |

## Changing the UI layout

1. Rearrange slots in `components/layout/StudioLayout.tsx` or `BatchLayout.tsx`.
2. Adjust `styles/layout.css`, and `styles/responsive.css` for small screens.
3. Change colors in `styles/tokens.css` and `components/waveform/theme.ts`.
   Use the semantic tokens (`--color-surface`, `--color-muted` …), not raw
   colors, so a theme can replace them all at once.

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
