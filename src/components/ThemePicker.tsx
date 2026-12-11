import { useId } from "react";
import { setTheme, useTheme } from "../hooks/useTheme";
import { THEMES } from "../theme/themes";

function Swatches({ colors }: { colors: readonly string[] }) {
  return (
    <span className="swatches" aria-hidden="true">
      {colors.map((color) => (
        <i key={color} style={{ background: color }} />
      ))}
    </span>
  );
}

/**
 * Header button that opens a list of themes. Uses the native popover, so a
 * click outside or Escape closes it. Picking a theme applies it immediately.
 */
export function ThemePicker() {
  const active = useTheme();
  const id = useId();
  const current = THEMES.find((t) => t.id === active) ?? THEMES[0];
  return (
    <>
      <button
        className="quiet theme-button"
        popoverTarget={`${id}-themes`}
        aria-label={`Theme: ${current.name}`}
      >
        <Swatches colors={current.swatches} />
        {current.name}
      </button>
      <div popover="auto" id={`${id}-themes`} className="theme-popover">
        <fieldset>
          <legend>Theme</legend>
          {THEMES.map((theme) => (
            <label key={theme.id} className="theme-option">
              <input
                type="radio"
                name={`${id}-theme`}
                value={theme.id}
                checked={theme.id === active}
                onChange={() => setTheme(theme.id)}
              />
              <Swatches colors={theme.swatches} />
              <span className="theme-text">
                <strong>{theme.name}</strong>
                <span className="hint">{theme.description}</span>
              </span>
            </label>
          ))}
        </fieldset>
      </div>
    </>
  );
}
