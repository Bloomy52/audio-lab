# Frontend structure

State lives in hooks, markup in components, placement in the layout files.

| Path | Contains |
| --- | --- |
| `src/components/layout/` | `StudioLayout` and `BatchLayout`: where each part goes, via named slots |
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

Hooks should not need to change for a visual redesign.

The browser tests find elements by accessible name ("Export & convert audio",
"Loop start frame", "Studio audio file" and so on). Renaming a label means
updating `tests/browser/workflows.spec.ts`.

## Layout problems to solve

- The studio is one long column: at 1280×800 even Play is below the fold.
- Job status, progress, Cancel and errors sit far above the Export button.
- No button is visually primary.
- Helper text sits flush against controls inside panels.
- Waveform time labels collide at phone widths.

## Known bugs (not layout)

- Changing loop bounds stops playback and rewinds, because `useSourcePreview`
  calls `loadBuffer`. `AudioStudioPlayer.setLoopPoints` can update bounds live.
- The result preview is hidden or shown based on the current output format, not
  the format of the rendered file (`showPreview` in `LoopStudio.tsx`).
- Clearing the bitrate or target size field turns it into `0`.
- Nothing warns before a refresh or tab close discards the session, or stops a
  file dropped outside the dropzone from replacing the page.
