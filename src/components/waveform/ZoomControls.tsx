export function ZoomControls({
  zoom,
  maxZoom,
  pan,
  onZoomChange,
  onPanChange,
}: {
  zoom: number;
  maxZoom: number;
  pan: number;
  onZoomChange: (zoom: number) => void;
  onPanChange: (pan: number) => void;
}) {
  return (
    <>
      <div className="zoom">
        <button
          onClick={() => onZoomChange(Math.max(1, zoom / 2))}
          aria-label="Zoom out waveform"
        >
          −
        </button>
        <span>{zoom.toFixed(1)}×</span>
        <button
          onClick={() => onZoomChange(Math.min(maxZoom, zoom * 2))}
          aria-label="Zoom in waveform"
        >
          +
        </button>
        <button
          className="quiet"
          onClick={() => {
            onZoomChange(1);
            onPanChange(0);
          }}
        >
          Fit waveform
        </button>
      </div>
      {zoom > 1 && (
        <label className="pan">
          Pan waveform
          <input
            type="range"
            min={0}
            max={1}
            step="any"
            value={pan}
            onChange={(e) => onPanChange(Number(e.target.value))}
          />
        </label>
      )}
    </>
  );
}
