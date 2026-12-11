import { useEffect, useState } from "react";
import type { LoadedAudioTrack } from "../types/audio";
import { assertRegion, findNearestZeroCrossing } from "../utils/zeroCrossing";
import type { JobState } from "./useJobState";

/** Loop start/end in source frames (exclusive end), plus the text drafts. */
export function useLoopBounds(track: LoadedAudioTrack | null, job: JobState) {
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState(1);
  const [draftStart, setDraftStart] = useState("0");
  const [draftEnd, setDraftEnd] = useState("1");
  useEffect(() => {
    setDraftStart(String(start));
    setDraftEnd(String(end));
  }, [start, end]);
  /** Sets bounds without validation, for freshly loaded tracks. */
  function reset(a: number, b: number) {
    setStart(a);
    setEnd(b);
  }
  function changeBounds(a: number, b: number) {
    if (!track) return;
    try {
      assertRegion(track.audioBuffer.length, a, b);
      reset(a, b);
      job.setError("");
    } catch (err) {
      job.setError(err instanceof Error ? err.message : String(err));
    }
  }
  function revertDrafts() {
    setDraftStart(String(start));
    setDraftEnd(String(end));
  }
  function commitDraft() {
    const a = Number(draftStart),
      b = Number(draftEnd);
    if (draftStart === "" || draftEnd === "") {
      job.setError("Both frame values are required.");
      revertDrafts();
      return;
    }
    changeBounds(a, b);
    if (
      !Number.isInteger(a) ||
      !Number.isInteger(b) ||
      a < 0 ||
      b <= a ||
      b > (track?.audioBuffer.length ?? 0)
    )
      revertDrafts();
  }
  function snap(which: "start" | "end" | "both") {
    if (!track) return;
    let a = start,
      b = end;
    const messages: string[] = [];
    if (which !== "end") {
      const res = findNearestZeroCrossing(
        track.audioBuffer,
        a,
        2500,
        "rising",
        0,
        b - 1,
      );
      if (res.found) a = res.sample;
      else messages.push("No nearby start crossing found.");
    }
    if (which !== "start") {
      const res = findNearestZeroCrossing(
        track.audioBuffer,
        b,
        2500,
        "rising",
        a + 1,
        track.audioBuffer.length - 1,
      );
      if (res.found) b = res.sample;
      else messages.push("No nearby end crossing found.");
    }
    changeBounds(a, b);
    job.setStatus(
      messages.join(" ") ||
        "Snapped to nearby channel-1 crossings. Audition the transition; snapping cannot guarantee a click-free stereo join.",
    );
  }
  return {
    start,
    end,
    draftStart,
    draftEnd,
    setDraftStart,
    setDraftEnd,
    reset,
    changeBounds,
    commitDraft,
    snap,
  };
}
export type LoopBounds = ReturnType<typeof useLoopBounds>;
