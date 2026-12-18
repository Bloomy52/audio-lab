import type { Dispatch, SetStateAction } from "react";
import type { DynamicRangeCompressorConfig } from "../../types/audio";
import { COMPRESSOR_CONTROLS, COMPRESSOR_PRESETS } from "./compressorOptions";

export function CompressorPanel({
  value,
  onChange,
  disabled,
}: {
  value: DynamicRangeCompressorConfig;
  onChange: Dispatch<SetStateAction<DynamicRangeCompressorConfig>>;
  disabled: boolean;
}) {
  return (
    <fieldset disabled={disabled} className="panel">
      <legend>Dynamic range compressor (export only)</legend>
      <label className="check">
        <input
          type="checkbox"
          checked={value.enabled}
          onChange={(e) =>
            onChange((v) => ({ ...v, enabled: e.target.checked }))
          }
        />
        Enable compressor
      </label>
      {value.enabled && (
        <>
          <div className="actions">
            {COMPRESSOR_PRESETS.map(({ name, settings }) => (
              <button
                key={name}
                onClick={() => onChange({ enabled: true, ...settings })}
              >
                {name}
              </button>
            ))}
          </div>
          <div className="control-grid">
            {COMPRESSOR_CONTROLS.map((c) => (
              <label key={c.key}>
                {c.label}: {value[c.key]}
                <input
                  type="range"
                  min={c.min}
                  max={c.max}
                  step={c.step}
                  value={value[c.key]}
                  onChange={(e) =>
                    onChange((v) => ({
                      ...v,
                      [c.key]: Number(e.target.value),
                    }))
                  }
                />
              </label>
            ))}
          </div>
        </>
      )}
      <p className="hint">
        Listen to the rendered output below to check DSP/normalization. They do
        not change source playback.
      </p>
    </fieldset>
  );
}
