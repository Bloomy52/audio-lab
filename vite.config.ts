import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
// The multithread FFmpeg core needs SharedArrayBuffer, which browsers only
// expose to cross-origin isolated pages.
const isolation = {
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Embedder-Policy": "require-corp",
};
// Exposes the direct dependencies, at their package-lock.json versions, to
// the About dialog.
const lockfile = (): Plugin => {
  const id = "virtual:dependencies";
  return {
    name: "lockfile-dependencies",
    resolveId: (source) => (source === id ? `\0${id}` : undefined),
    load(resolved) {
      if (resolved !== `\0${id}`) return;
      // Absolute paths: in dev, Vite resolves a relative watch file like an
      // import from the virtual module, which fails.
      const pkgPath = fileURLToPath(new URL("package.json", import.meta.url));
      const lockPath = fileURLToPath(
        new URL("package-lock.json", import.meta.url),
      );
      const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
      const lock = JSON.parse(readFileSync(lockPath, "utf8"));
      this.addWatchFile(pkgPath);
      this.addWatchFile(lockPath);
      const dependencies = Object.keys(pkg.dependencies)
        .sort((a, b) => a.localeCompare(b))
        .map((name) => ({
          name,
          version: lock.packages[`node_modules/${name}`].version,
        }));
      return `export default ${JSON.stringify(dependencies)};`;
    },
  };
};
export default defineConfig({
  base: "./",
  plugins: [react(), tailwindcss(), lockfile()],
  optimizeDeps: { exclude: ["@ffmpeg/ffmpeg"] },
  // A fixed port of its own, so an open tab from another Vite project on the
  // default 5173 can't request its modules from this server. strictPort fails
  // loudly instead of silently moving to another port.
  server: { headers: isolation, port: 5180, strictPort: true },
  preview: { headers: isolation },
});
