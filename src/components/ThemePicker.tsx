import { useId } from "react";
import { setTheme, useTheme } from "../hooks/useTheme";
import { resetTools, setToolEnabled, useTools } from "../hooks/useTools";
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

/** "On by default in Instrument." — or a note that no theme turns it on. */
function defaultNote(toolId: string) {
  const names = THEMES.filter((t) =>
    (t.tools as readonly string[]).includes(toolId),
  ).map((t) => t.name);
  return names.length
    ? `On by default in ${names.join(" and ")}.`
    : "Off by default in every theme.";
}

/**
 * Header button that opens the theme list and the optional tools. Uses the
 * native popover, so a click outside or Escape closes it. Changes apply
 * immediately.
 */
export function ThemePicker() {
  const active = useTheme();
  const { tools, customized } = useTools();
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
        <fieldset className="tool-options">
          <legend>Tools</legend>
          {tools.map((tool) => (
            <label key={tool.id} className="check tool-option">
              <input
                type="checkbox"
                checked={tool.enabled}
                onChange={(e) => setToolEnabled(tool.id, e.target.checked)}
              />
              <span className="theme-text">
                <strong>{tool.name}</strong>
                <span className="hint">
                  {tool.description} {defaultNote(tool.id)}
                </span>
              </span>
            </label>
          ))}
          {customized && (
            <button className="quiet" onClick={resetTools}>
              Use theme defaults
            </button>
          )}
        </fieldset>
      </div>
    </>
  );
}
