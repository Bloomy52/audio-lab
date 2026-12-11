/** 3.2145 → "0:03.215". Minutes are not padded; seconds always have 3 decimals. */
export function formatClock(seconds: number): string {
  const safe = Math.max(0, seconds);
  const minutes = Math.floor(safe / 60);
  const rest = (safe - minutes * 60).toFixed(3).padStart(6, "0");
  // toFixed can round 59.9996 up to "60.000".
  return rest === "60.000" ? `${minutes + 1}:00.000` : `${minutes}:${rest}`;
}

/** Seconds with millisecond precision, for loop bounds: "1.920 s". */
export const formatSeconds = (seconds: number) => `${seconds.toFixed(3)} s`;
