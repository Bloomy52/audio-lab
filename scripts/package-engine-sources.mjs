// Packs the complete source of the bundled FFmpeg core for a release: every
// upstream project at its pinned commit, plus our patches and build files.
import { execFileSync } from "node:child_process";
import {
  copyFile,
  mkdir,
  readFile,
  readdir,
  rm,
  writeFile,
} from "node:fs/promises";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const vendor = new URL("vendor/ffmpeg/", root);
const { version } = JSON.parse(
  await readFile(new URL("package.json", root), "utf8"),
);
const { sources } = JSON.parse(
  await readFile(new URL("manifest.json", vendor), "utf8"),
);
const tag = process.argv[2] ?? `v${version}`;
if (!/^v?\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(tag)) {
  throw new Error(
    "Release tag must be a version such as v1.2.3 or v1.2.3-beta.1",
  );
}

const artifacts = new URL("artifacts/", root);
const name = `audio-lab-engine-sources-${tag}`;
const staging = new URL(`${name}/`, artifacts);
await rm(staging, { recursive: true, force: true });
await mkdir(new URL("vendor/ffmpeg/", staging), { recursive: true });

for (const { dir, repo, commit } of sources) {
  const target = new URL(`${dir}/`, staging);
  await mkdir(target);
  const git = (...args) =>
    execFileSync("git", ["-c", "core.autocrlf=false", ...args], {
      cwd: target,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "inherit"],
    }).trim();
  git("init", "--quiet");
  git("fetch", "--quiet", "--depth", "1", repo, commit);
  // Check out rather than `git archive`, which drops export-ignore files.
  git("checkout", "--quiet", "--detach", "FETCH_HEAD");
  const head = git("rev-parse", "HEAD");
  if (head !== commit)
    throw new Error(`${dir}: expected ${commit}, got ${head}`);
  await rm(new URL(".git/", target), { recursive: true, force: true });
  console.log(`${dir} ${commit}`);
}

// The compiled cores are what this archive is the source for, so leave them out.
for (const file of await readdir(vendor)) {
  if (/^ffmpeg-core\..*(js|wasm)$/.test(file)) continue;
  await copyFile(
    new URL(file, vendor),
    new URL(`vendor/ffmpeg/${file}`, staging),
  );
}
await copyFile(
  new URL("THIRD_PARTY_LICENSES.txt", root),
  new URL("THIRD_PARTY_LICENSES.txt", staging),
);
await writeFile(
  new URL("README.md", staging),
  `# Audio Lab ${tag}: audio engine source

Complete source for ffmpeg-core.js and ffmpeg-core.wasm as shipped in Audio Lab
${tag}. Licenses are in THIRD_PARTY_LICENSES.txt and in each source directory.

| Directory | Upstream | Commit |
| --- | --- | --- |
${sources.map(({ dir, repo, commit }) => `| ${dir} | ${repo} | ${commit} |`).join("\n")}

The upstream directories are unmodified. Our patches, build configuration and
rebuild steps are in vendor/ffmpeg/; start with vendor/ffmpeg/AUDIO-BUILD.md.

Those steps download the same commits from GitHub. To use the copies here
instead, use ffmpeg.wasm/ and FFmpeg/ in place of the two git clones. Then copy
lame, Ogg, opus, vorbis, zlib and FFmpeg into the ffmpeg.wasm directory and
replace each \`ADD https://github.com/...\` line in Dockerfile.audio-arm64 with a
COPY of the matching directory, for example \`COPY lame /src\`.
`,
);

const archive = `${name}.tar.gz`;
execFileSync("tar", ["-czf", archive, name], {
  cwd: artifacts,
  stdio: "inherit",
  env: { ...process.env, COPYFILE_DISABLE: "1" }, // no ._ files from macOS tar
});
await rm(staging, { recursive: true, force: true });
console.log(`Created ${fileURLToPath(new URL(archive, artifacts))}`);
