import { test, expect } from "@playwright/test";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { sine } from "../helpers.mjs";
import {
  createWavSmplChunk,
  injectLoopChunks,
  loopFromFrames,
  readAudioMetadata,
} from "../../src/utils/audioMetadata";
const payload = (name = "test.wav", seconds = 2) => ({
  name,
  mimeType: "audio/wav",
  buffer: Buffer.from(sine(seconds)),
});
async function openAudio(page: any, file = payload()) {
  await page.getByLabel("Studio audio file").setInputFiles(file);
  await expect(
    page.getByRole("button", { name: "Export & convert audio" }),
  ).toBeEnabled();
}
async function exportFile(page: any) {
  await page.getByRole("button", { name: "Export & convert audio" }).click();
  await expect(
    page.getByRole("link", { name: "Download rendered file" }),
  ).toBeVisible();
  const promise = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download rendered file" }).click();
  const download = await promise;
  return fs.readFileSync(await download.path());
}
test("load, frame edit, export metadata, stale result, tab persistence and accessible help", async ({
  page,
}) => {
  const exceptions: string[] = [];
  page.on("pageerror", (e) => exceptions.push(e.message));
  await page.goto("/");
  await openAudio(page);
  await page
    .getByRole("spinbutton", { name: "Loop start frame", exact: true })
    .fill("4800");
  await page
    .getByRole("spinbutton", { name: "Loop start frame", exact: true })
    .press("Tab");
  await expect(
    page.getByRole("spinbutton", { name: "Loop start frame", exact: true }),
  ).toHaveValue("4800");
  const bytes = await exportFile(page);
  const meta = readAudioMetadata(bytes);
  expect(meta.sampleRate).toBe(48000);
  expect(meta.loop?.loopStartSample).toBe(4800);
  expect(meta.loop?.loopEndSample).toBe(96000);
  await page
    .getByRole("spinbutton", { name: "Loop start frame", exact: true })
    .fill("5000");
  await page
    .getByRole("spinbutton", { name: "Loop start frame", exact: true })
    .press("Tab");
  await expect(
    page.getByRole("heading", { name: /Previous rendered output/ }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Batch converter", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Loop & edit studio", exact: true })
    .click();
  await expect(
    page.getByRole("spinbutton", { name: "Loop start frame", exact: true }),
  ).toHaveValue("5000");
  await page.getByRole("button", { name: "Help & shortcuts" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).not.toBeVisible();
  expect(exceptions).toEqual([]);
  const screenshots = new URL("../../artifacts/screenshots/", import.meta.url);
  fs.mkdirSync(screenshots, { recursive: true });
  await page.screenshot({
    path: new URL("studio.png", screenshots).pathname,
    fullPage: true,
  });
});
test("batch keeps rows/results across tabs and ZIP names do not collide", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Batch converter", exact: true })
    .click();
  const section = page.getByRole("region", {
    name: "Batch converter",
    exact: true,
  });
  await page
    .getByLabel("Batch audio files")
    .setInputFiles([payload("same.wav"), payload("same.aiff")]);
  await section
    .getByRole("button", { name: "Convert pending / retry failed" })
    .click();
  await expect(
    section.getByRole("button", { name: "Download completed as ZIP" }),
  ).toBeEnabled();
  await page
    .getByRole("button", { name: "Loop & edit studio", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Batch converter", exact: true })
    .click();
  await expect(
    section.getByText("same (2).mp3", { exact: false }).first(),
  ).toBeVisible();
  const downloadPromise = page.waitForEvent("download");
  await section
    .getByRole("button", { name: "Download completed as ZIP" })
    .click();
  const download = await downloadPromise;
  const JSZip = (await import("jszip")).default;
  const zip = await JSZip.loadAsync(fs.readFileSync(await download.path()));
  expect(Object.keys(zip.files)).toEqual(["same.mp3", "same (2).mp3"]);
});
test("trusted fixture files load with their source rates and original frame markers", async ({
  page,
}) => {
  const path = new URL("../fixtures.local.json", import.meta.url);
  test.skip(!fs.existsSync(path), "Local private fixture manifest is optional");
  const fixtures = JSON.parse(fs.readFileSync(path, "utf8"));
  await page.goto("/");
  for (const fixture of fixtures) {
    await page.getByLabel("Studio audio file").setInputFiles(fixture.path);
    await expect(
      page.getByRole("heading", {
        name: fixture.path.split("/").pop(),
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Export & convert audio" }),
    ).toBeEnabled();
    const start = page.getByRole("spinbutton", {
      name: "Loop start frame",
      exact: true,
    });
    expect(await start.inputValue()).toBe(String(fixture.loopStart ?? 0));
    if (fixture.loopEnd)
      await expect(
        page.getByRole("spinbutton", { name: "Loop end frame", exact: true }),
      ).toHaveValue(String(fixture.loopEnd));
    const bytes = await exportFile(page);
    expect(readAudioMetadata(bytes).sampleRate).toBe(fixture.rate);
  }
});
test("touch can drag markers, resize redraws, region export uses worker and true length", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await page.goto("/");
  await openAudio(page);
  const canvas = page.getByRole("img", { name: /Audio waveform/ });
  await page.setViewportSize({ width: 430, height: 844 });
  await expect
    .poll(() =>
      canvas.evaluate(
        // The bitmap fills the content box, inside any theme border.
        (el) =>
          el.width ===
          Math.round(
            (el.getBoundingClientRect().width -
              (el.offsetWidth - el.clientWidth)) *
              devicePixelRatio,
          ),
      ),
    )
    .toBe(true);
  await page.setViewportSize({ width: 390, height: 844 });
  await canvas.scrollIntoViewIfNeeded();
  const rect = (await canvas.boundingBox())!;
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
  const cdp = await context.newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: rect.x + rect.width - 2, y: rect.y + 100 }],
  });
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [{ x: rect.x + rect.width * 0.7, y: rect.y + 100 }],
  });
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  expect(
    Number(
      await page
        .getByRole("spinbutton", { name: "Loop end frame", exact: true })
        .inputValue(),
    ),
  ).toBeLessThan(96000);
  await page
    .getByRole("combobox", { name: "Content", exact: true })
    .selectOption("region");
  await page.getByRole("slider", { name: "Overlap crossfade (ms)" }).fill("25");
  const end = Number(
    await page
      .getByRole("spinbutton", { name: "Loop end frame", exact: true })
      .inputValue(),
  );
  await page
    .getByRole("slider", { name: "Overlap crossfade (ms)" })
    .press("Tab");
  const exportButton = page.getByRole("button", {
    name: "Export & convert audio",
  });
  await exportButton.scrollIntoViewIfNeeded();

  await exportButton.tap();
  const link = page.getByRole("link", { name: "Download rendered file" });
  await expect(link).toBeVisible();
  const downloadPromise = page.waitForEvent("download");
  await link.tap();
  const download = await downloadPromise;
  const bytes = fs.readFileSync(await download.path());
  expect(readAudioMetadata(bytes).frames).toBe(end - 1200);
  await context.close();
});
test("cancellation releases controls and the engine recovers for the next conversion", async ({
  page,
}) => {
  await page.goto("/");
  await openAudio(page, payload("cancel.wav", 15));
  await page.getByRole("button", { name: "Export & convert audio" }).click();
  await page.getByRole("button", { name: "Cancel operation" }).click();
  await expect(
    page.getByRole("button", { name: "Export & convert audio" }),
  ).toBeEnabled();
  await expect(page.getByRole("alert")).toContainText("cancelled");
  const bytes = await exportFile(page);
  expect(readAudioMetadata(bytes).frames).toBe(15 * 48000);
});
test("imported WAV marker fixture is restored exactly without automatic snapping", async ({
  page,
}) => {
  const bytes = injectLoopChunks(
    sine(2),
    "wav",
    loopFromFrames(123, 90001, 48000),
    48000,
  );
  await page.goto("/");
  await openAudio(page, {
    name: "markers.wav",
    mimeType: "audio/wav",
    buffer: Buffer.from(bytes),
  });
  await expect(
    page.getByRole("spinbutton", { name: "Loop start frame", exact: true }),
  ).toHaveValue("123");
  await expect(
    page.getByRole("spinbutton", { name: "Loop end frame", exact: true }),
  ).toHaveValue("90001");
  const out = readAudioMetadata(await exportFile(page));
  expect(out.loop?.loopStartSample).toBe(123);
  expect(out.loop?.loopEndSample).toBe(90001);
  expect(createWavSmplChunk(123, 90001).length).toBe(68);
});

test("studio, batch and help have no serious automated accessibility violations", async ({
  page,
}) => {
  const AxeBuilder = (await import("@axe-core/playwright")).default;
  await page.goto("/");
  await openAudio(page);
  let results = await new AxeBuilder({ page }).analyze();
  expect(
    results.violations.filter((v) =>
      ["serious", "critical"].includes(v.impact ?? ""),
    ),
  ).toEqual([]);
  await page.getByRole("button", { name: "Help & shortcuts" }).click();
  results = await new AxeBuilder({ page }).analyze();
  expect(
    results.violations.filter((v) =>
      ["serious", "critical"].includes(v.impact ?? ""),
    ),
  ).toEqual([]);
  await page.keyboard.press("Escape");
  await page
    .getByRole("button", { name: "Batch converter", exact: true })
    .click();
  results = await new AxeBuilder({ page }).analyze();
  expect(
    results.violations.filter((v) =>
      ["serious", "critical"].includes(v.impact ?? ""),
    ),
  ).toEqual([]);
});

test("native decoder failure falls back to the local engine at the source rate", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const native = OfflineAudioContext.prototype.decodeAudioData;
    let first = true;
    OfflineAudioContext.prototype.decodeAudioData = function (
      data: ArrayBuffer,
    ) {
      if (first) {
        first = false;
        return Promise.reject(
          new DOMException(
            "Simulated unsupported browser codec",
            "EncodingError",
          ),
        );
      }
      return native.call(this, data);
    } as typeof native;
  });
  await page.goto("/");
  await openAudio(page, {
    name: "fallback.wav",
    mimeType: "audio/wav",
    buffer: Buffer.from(sine(1, 44100)),
  });
  await page
    .getByRole("combobox", { name: "Content", exact: true })
    .selectOption("region");
  const bytes = await exportFile(page);
  expect(readAudioMetadata(bytes).sampleRate).toBe(44100);
  expect(readAudioMetadata(bytes).frames).toBe(44100);
});
test("trusted AIFF loop-region export has exactly the original selected PCM", async ({
  page,
}) => {
  const manifest = new URL("../fixtures.local.json", import.meta.url);
  test.skip(!fs.existsSync(manifest), "Private fixtures are optional");
  const fixture = JSON.parse(fs.readFileSync(manifest, "utf8")).find(
    (f: any) => f.name === "aiff-looped",
  );
  await page.goto("/");
  await page.getByLabel("Studio audio file").setInputFiles(fixture.path);
  await expect(
    page.getByRole("button", { name: "Export & convert audio" }),
  ).toBeEnabled();
  await page
    .getByRole("combobox", { name: "Content", exact: true })
    .selectOption("region");
  const bytes = await exportFile(page);
  const meta = readAudioMetadata(bytes);
  expect(meta.frames).toBe(fixture.loopEnd - fixture.loopStart);
  expect(meta.loop?.loopStartSample).toBe(0);
  expect(meta.loop?.loopEndSample).toBe(meta.frames);
  const dir = new URL("../../artifacts/fixture-tests/", import.meta.url);
  fs.mkdirSync(dir, { recursive: true });
  const out = new URL("browser-aiff-region.wav", dir);
  fs.writeFileSync(out, bytes);
  const { execFileSync } = await import("node:child_process");
  const expected = execFileSync(
    "ffmpeg",
    [
      "-v",
      "error",
      "-i",
      fixture.path,
      "-map",
      "0:a:0",
      "-af",
      `atrim=start_sample=${fixture.loopStart}:end_sample=${fixture.loopEnd}`,
      "-f",
      "hash",
      "-hash",
      "sha256",
      "-",
    ],
    { encoding: "utf8" },
  );
  const actual = execFileSync(
    "ffmpeg",
    [
      "-v",
      "error",
      "-i",
      out.pathname,
      "-map",
      "0:a:0",
      "-f",
      "hash",
      "-hash",
      "sha256",
      "-",
    ],
    { encoding: "utf8" },
  );
  expect(actual).toBe(expected);
});

test("footer opens About and third-party licenses dialogs and links to source", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "About", exact: true }).click();
  const about = page.getByRole("dialog", { name: "About Audio Lab" });
  await expect(about).toBeVisible();
  await expect(about).toContainText("Copyright (c) 2026 Louie Bloomberg");
  await expect(about).toContainText(
    "This project is licensed under the MIT License.",
  );
  const pkg = JSON.parse(
    fs.readFileSync(new URL("../../package.json", import.meta.url), "utf8"),
  );
  await expect(about).toContainText(`Version ${pkg.version}`);
  const lock = JSON.parse(
    fs.readFileSync(
      new URL("../../package-lock.json", import.meta.url),
      "utf8",
    ),
  );
  const items = about.locator(".deps li");
  await expect(items).toHaveCount(Object.keys(pkg.dependencies).length);
  for (const name of Object.keys(pkg.dependencies)) {
    const version = lock.packages[`node_modules/${name}`].version;
    await expect(
      items.filter({ hasText: `${name} ${version}` }).first(),
    ).toBeVisible();
  }
  await expect(about).not.toContainText("Development dependencies");
  await page.keyboard.press("Escape");
  await expect(about).not.toBeVisible();
  await page.getByRole("button", { name: "Third-party licenses" }).click();
  const licenses = page.getByRole("dialog", { name: "Third-party licenses" });
  await expect(licenses).toBeVisible();
  await expect(licenses).toContainText(
    "THIRD-PARTY SOFTWARE NOTICES AND LICENSES",
  );
  await page.keyboard.press("Escape");
  await expect(licenses).not.toBeVisible();
  await expect(page.getByRole("link", { name: "Source code" })).toHaveAttribute(
    "href",
    "https://github.com/Bloomy52/audio-lab",
  );
});
test("built site works from a GitHub Pages-style subdirectory without external requests", async ({
  browser,
}) => {
  // A plain static server that, like GitHub Pages, sends no isolation headers.
  const base = new URL("../../dist/", import.meta.url);
  const types: Record<string, string> = {
    ".js": "application/javascript",
    ".css": "text/css",
    ".wasm": "application/wasm",
    ".svg": "image/svg+xml",
    ".html": "text/html",
  };
  const server = http.createServer((req, res) => {
    const pathname = new URL(req.url!, "http://localhost").pathname;
    if (!pathname.startsWith("/audio-lab/")) return res.writeHead(404).end();
    const file = pathname.slice("/audio-lab/".length) || "index.html";
    try {
      res.writeHead(200, {
        "Content-Type": types[path.extname(file)] ?? "application/octet-stream",
      });
      res.end(fs.readFileSync(new URL(file, base)));
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const origin = `http://127.0.0.1:${(server.address() as any).port}`;
  const context = await browser.newContext();
  const requests: string[] = [];
  context.on("request", (request) => {
    requests.push(request.url());
    expect(request.method()).toBe("GET");
  });
  const page = await context.newPage();
  await page.goto(`${origin}/audio-lab/`);
  // The service worker isolates the page, reloading it once.
  await page.waitForFunction(() => self.crossOriginIsolated);
  await openAudio(page);
  const bytes = await exportFile(page);
  expect(readAudioMetadata(bytes).frames).toBe(96000);
  expect(requests.every((url) => new URL(url).origin === origin)).toBe(true);
  await context.close();
  server.close();
});

test("themes apply to the page and waveform, persist, and stay accessible", async ({
  page,
}) => {
  const AxeBuilder = (await import("@axe-core/playwright")).default;
  // Background colour of each theme's waveform canvas (--color-wave-bg).
  const canvasBackgrounds: Record<string, [number, number, number]> = {
    Refined: [8, 14, 27],
    Sampler: [26, 18, 5],
    Instrument: [21, 26, 32],
    Console: [17, 23, 20],
    Loop: [17, 15, 35],
  };
  await page.goto("/");
  await openAudio(page);
  await expect(
    page.getByRole("button", { name: "Theme: Refined" }),
  ).toBeVisible();
  const canvas = page.getByRole("img", { name: /Audio waveform/ });
  for (const [name, rgb] of Object.entries(canvasBackgrounds)) {
    await page.getByRole("button", { name: /^Theme:/ }).click();
    await page.getByRole("radio", { name: new RegExp(`^${name}`) }).check();
    await page.keyboard.press("Escape");
    await expect(
      page.getByRole("button", { name: `Theme: ${name}` }),
    ).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute(
      "data-theme",
      name.toLowerCase(),
    );
    // Just below the time band (24 px plain, 36 px ruler), above the waveform
    // even when a tool such as the loop preview makes the canvas shorter.
    await expect
      .poll(() =>
        canvas.evaluate((el: HTMLCanvasElement) => {
          const dpr = el.width / el.getBoundingClientRect().width;
          const [r, g, b] = el
            .getContext("2d")!
            .getImageData(
              Math.round(60 * dpr),
              Math.round(40 * dpr),
              1,
              1,
            ).data;
          return [r, g, b];
        }),
      )
      .toEqual(rgb);
    const results = await new AxeBuilder({ page }).analyze();
    expect(
      results.violations
        .filter((v) => ["serious", "critical"].includes(v.impact ?? ""))
        .map((v) => `${name}: ${v.id}`),
    ).toEqual([]);
  }
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "loop");
  await expect(page.getByRole("button", { name: "Theme: Loop" })).toBeVisible();
});

test("frame ruler follows the theme default until the person chooses", async ({
  page,
}) => {
  await page.goto("/");
  await openAudio(page);
  const canvas = page.getByRole("img", { name: /Audio waveform/ });
  const ruler = page.getByRole("checkbox", { name: /^Frame ruler/ });
  const openPicker = () =>
    page.getByRole("button", { name: /^Theme:/ }).click();
  const pickTheme = (name: string) =>
    page.getByRole("radio", { name: new RegExp(`^${name}`) }).check();

  // Off by default in Refined, on by default in Instrument.
  await expect(canvas).toHaveAttribute("data-frame-ruler", "off");
  await openPicker();
  await expect(ruler).not.toBeChecked();
  await pickTheme("Instrument");
  await expect(ruler).toBeChecked();
  await expect(canvas).toHaveAttribute("data-frame-ruler", "on");

  // The person's choice overrides the theme and survives a reload.
  await ruler.uncheck();
  await expect(canvas).toHaveAttribute("data-frame-ruler", "off");
  await page.reload();
  await openAudio(page);
  await expect(canvas).toHaveAttribute("data-frame-ruler", "off");

  // "Use theme defaults" hands the choice back to the theme.
  await openPicker();
  await page.getByRole("button", { name: "Use theme defaults" }).click();
  await expect(ruler).toBeChecked();
  await expect(canvas).toHaveAttribute("data-frame-ruler", "on");
  await expect(
    page.getByRole("button", { name: "Use theme defaults" }),
  ).toHaveCount(0);
  await pickTheme("Refined");
  await expect(canvas).toHaveAttribute("data-frame-ruler", "off");
});

test("level meter reads the playing source and follows its tool setting", async ({
  page,
}) => {
  await page.goto("/");
  await openAudio(page);
  const meter = page.getByRole("img", { name: /Level meter/ });
  const openPicker = () =>
    page.getByRole("button", { name: /^Theme:/ }).click();

  // Off in Refined; on by default in Console.
  await expect(meter).toHaveCount(0);
  await openPicker();
  await page.getByRole("radio", { name: /^Console/ }).check();
  await page.keyboard.press("Escape");
  await expect(meter).toBeVisible();

  // The test file is a sine at half amplitude: -6 dBFS.
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect.poll(() => meter.getAttribute("data-peak-db")).toBe("-6");
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await expect
    .poll(() => meter.getAttribute("data-peak-db"), { timeout: 5000 })
    .toBe("-48");

  // Any theme can turn it on.
  await openPicker();
  await page.getByRole("radio", { name: /^Refined/ }).check();
  await expect(meter).toHaveCount(0);
  await page.getByRole("checkbox", { name: /^Level meter/ }).check();
  await expect(meter).toBeVisible();
});

test("loop preview measures the join and follows its tool setting", async ({
  page,
}) => {
  await page.goto("/");
  await openAudio(page, payload("preview.wav", 8));
  const preview = page.getByRole("region", { name: "Loop preview" });
  // The value beside a label in the join measurements.
  const stat = (name: string) => preview.locator(`dt:text-is("${name}") + dd`);
  const setBounds = async (start: number, end: number) => {
    for (const [name, value] of [
      ["Loop start frame", start],
      ["Loop end frame", end],
    ] as const) {
      const input = page.getByRole("spinbutton", { name, exact: true });
      await input.fill(String(value));
      await input.press("Enter");
    }
  };

  // Off in Refined; on by default in Loop.
  await expect(preview).toHaveCount(0);
  await page.getByRole("button", { name: /^Theme:/ }).click();
  await page.getByRole("radio", { name: /^Loop/ }).check();
  await page.keyboard.press("Escape");
  await expect(preview).toBeVisible();

  // 8 s of a 440 Hz sine at 48 kHz is whole cycles: the join steps no more
  // than the audio already does nearby.
  await expect(stat("Step at the join")).toHaveText("−31 dBFS");
  await expect(stat("Largest step nearby")).toHaveText("−31 dBFS");

  // Ending mid-cycle makes a jump well above anything nearby.
  await setBounds(1000, 100050);
  await expect(stat("Step at the join")).toHaveText("−20 dBFS");
  await expect(stat("Largest step nearby")).toHaveText("−31 dBFS");
});

test("Sampler and Instrument draw their own handles; Sampler puts the queue on screen", async ({
  page,
}) => {
  await page.goto("/");
  await openAudio(page);
  const canvas = page.getByRole("img", { name: /Audio waveform/ });
  const pickTheme = async (name: string) => {
    await page.getByRole("button", { name: /^Theme:/ }).click();
    await page.getByRole("radio", { name: new RegExp(`^${name}`) }).check();
    await page.keyboard.press("Escape");
  };
  await expect(canvas).toHaveAttribute("data-handles", "tab");
  await pickTheme("Sampler");
  await expect(canvas).toHaveAttribute("data-handles", "flag");
  await pickTheme("Instrument");
  await expect(canvas).toHaveAttribute("data-handles", "caliper");

  await page
    .getByRole("button", { name: "Batch converter", exact: true })
    .click();
  const queue = page.locator(".queue");
  await expect(queue).not.toHaveClass(/queue-screen/);
  await pickTheme("Sampler");
  await expect(queue).toHaveClass(/queue-screen/);
});

test("Sampler slice pads trigger slices, span loop bounds, and adjust pitch", async ({
  page,
}) => {
  await page.goto("/");
  await openAudio(page);
  const padsRegion = page.getByRole("region", { name: "Sampler pads" });
  await expect(padsRegion).toHaveCount(0);

  await page.getByRole("button", { name: /^Theme:/ }).click();
  await page.getByRole("radio", { name: /^Sampler/ }).check();
  await page.keyboard.press("Escape");
  await expect(padsRegion).toBeVisible();

  await expect(padsRegion.locator(".sampler-pad")).toHaveCount(8);
  await padsRegion.getByRole("button", { name: "4", exact: true }).click();
  await expect(padsRegion.locator(".sampler-pad")).toHaveCount(4);

  // Trigger pad 2 and crop loop to that slice (second quarter of 96000 frames).
  await padsRegion.getByRole("button", { name: /^Pad 0?2\b/ }).click();
  await padsRegion.getByRole("button", { name: "Loop to pad" }).click();
  await expect(
    page.getByRole("spinbutton", { name: "Loop start frame", exact: true }),
  ).toHaveValue("24000");
  await expect(
    page.getByRole("spinbutton", { name: "Loop end frame", exact: true }),
  ).toHaveValue("48000");

  // Pitch slider changes readout and Reset restores 0 st.
  const pitch = padsRegion.getByRole("slider", { name: /^Pitch/ });
  await pitch.fill("5");
  await expect(padsRegion.locator(".sampler-pitch-value")).toHaveText("+5 st");
  await padsRegion.getByRole("button", { name: "Reset" }).click();
  await expect(padsRegion.locator(".sampler-pitch-value")).toHaveText("0 st");
});

test("Instrument signal scope measures selection, reads cursor on hover, and locks loop length", async ({
  page,
}) => {
  await page.goto("/");
  await openAudio(page);
  const scope = page.getByRole("region", { name: "Signal scope" });
  const stat = (name: string) => scope.locator(`dt:text-is("${name}") + dd`);
  await expect(scope).toHaveCount(0);

  await page.getByRole("button", { name: /^Theme:/ }).click();
  await page.getByRole("radio", { name: /^Instrument/ }).check();
  await page.keyboard.press("Escape");
  await expect(scope).toBeVisible();

  await expect(stat("Peak")).toHaveText("−6.0 dBFS");
  await expect(stat("RMS")).toHaveText("−9.0 dBFS");
  await expect(stat("Crest")).toHaveText("3.0 dB");
  await expect(stat("DC offset")).toHaveText("0.000");
  await expect(stat("Rate / BPM")).toHaveText("120.0 BPM (4/4)");
  await expect(stat("Cursor")).toHaveText("Hover waveform");

  // Hovering the waveform updates the cursor frame & sample readout.
  const canvas = page.getByRole("img", { name: /Audio waveform/ });
  const box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
  await expect(stat("Cursor")).not.toHaveText("Hover waveform");

  // Locking loop length makes dragging IN shift OUT by the same amount.
  for (const [name, value] of [
    ["Loop start frame", 0],
    ["Loop end frame", 48000],
  ] as const) {
    const input = page.getByRole("spinbutton", { name, exact: true });
    await input.fill(String(value));
    await input.press("Enter");
  }
  const lockButton = scope.getByRole("button", { name: "Lock loop length" });
  await lockButton.click();
  await expect(lockButton).toHaveAttribute("aria-pressed", "true");
  await page.mouse.move(box.x + 2, box.y + 42);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.25, box.y + 42, { steps: 5 });
  await page.mouse.up();
  const startVal = Number(
    await page
      .getByRole("spinbutton", { name: "Loop start frame", exact: true })
      .inputValue(),
  );
  const endVal = Number(
    await page
      .getByRole("spinbutton", { name: "Loop end frame", exact: true })
      .inputValue(),
  );
  expect(startVal).toBeGreaterThan(10000);
  expect(endVal - startVal).toBe(48000);
});

test("Console monitor provides routing switches, peak hold, and stereo correlation", async ({
  page,
}) => {
  await page.goto("/");
  await openAudio(page);
  const monitor = page.getByRole("region", { name: "Monitor" });
  await expect(monitor).toHaveCount(0);

  await page.getByRole("button", { name: /^Theme:/ }).click();
  await page.getByRole("radio", { name: /^Console/ }).check();
  await page.keyboard.press("Escape");
  await expect(monitor).toBeVisible();

  const mono = monitor.getByRole("button", { name: "Mono" });
  const dim = monitor.getByRole("button", { name: "Dim −15 dB" });
  const mute = monitor.getByRole("button", { name: "Mute" });
  await mono.click();
  await expect(mono).toHaveAttribute("aria-pressed", "true");
  await dim.click();
  await expect(dim).toHaveAttribute("aria-pressed", "true");
  await mute.click();
  await expect(mute).toHaveAttribute("aria-pressed", "true");

  // Pre-fader peak hold and correlation still read the stereo sine while muted.
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect
    .poll(() => monitor.locator("[data-peak-hold]").textContent())
    .toBe("−6.0 dB");
  await expect
    .poll(() => monitor.locator(".corr-value").textContent())
    .toBe("+1.00");
  await page.getByRole("button", { name: "Pause", exact: true }).click();

  // Clicking CLIP clears held peak back to −∞.
  await monitor.getByRole("button", { name: "CLIP" }).click();
  await expect(monitor.locator("[data-peak-hold]")).toHaveText("−∞");
});

test("pre-redesign fixes: live loop edits, clearable numbers, rendered-format preview, page guards", async ({
  page,
}) => {
  await page.goto("/");
  await openAudio(page);

  // Editing a bound while playing keeps playback going instead of rewinding.
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Pause", exact: true }),
  ).toBeVisible();
  const endField = page.getByRole("spinbutton", {
    name: "Loop end frame",
    exact: true,
  });
  await endField.fill("90000");
  await endField.press("Enter");
  await expect(endField).toHaveValue("90000");
  await expect(
    page.getByRole("button", { name: "Pause", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Pause", exact: true }).click();

  // Clearing a number field restores its value rather than turning it to 0.
  await page.getByRole("tab", { name: "Output" }).click();
  const format = page.getByRole("combobox", { name: "Format", exact: true });
  await format.selectOption("opus");
  const bitrate = page.getByRole("spinbutton", { name: "Bitrate (kbps)" });
  const before = await bitrate.inputValue();
  expect(Number(before)).toBeGreaterThan(0);
  await bitrate.fill("");
  await bitrate.blur();
  await expect(bitrate).toHaveValue(before);

  // The preview follows the rendered file's format, not the current setting.
  await format.selectOption("wav");
  await page.getByRole("button", { name: "Export & convert audio" }).click();
  const preview = page.getByLabel("Rendered output preview");
  await expect(preview).toBeVisible();
  await format.selectOption("raw_pcm");
  await expect(preview).toBeVisible();
  await page.getByRole("button", { name: "Export & convert audio" }).click();
  await expect(preview).toHaveCount(0);
  await format.selectOption("wav");
  await expect(preview).toHaveCount(0);

  // A file dropped outside a drop zone is refused rather than opened.
  const refused = await page.evaluate(() => {
    const data = new DataTransfer();
    data.items.add(new File(["x"], "stray.wav", { type: "audio/wav" }));
    const drop = new DragEvent("drop", {
      dataTransfer: data,
      bubbles: true,
      cancelable: true,
    });
    document.querySelector("footer")!.dispatchEvent(drop);
    return drop.defaultPrevented;
  });
  expect(refused).toBe(true);

  // Leaving with a track loaded asks first.
  const dialog = page.waitForEvent("dialog");
  void page.close({ runBeforeUnload: true });
  const shown = await dialog;
  expect(shown.type()).toBe("beforeunload");
  await shown.accept();
});
