# Bundled FFmpeg WebAssembly core

Audio Lab uses a custom multithread audio-only FFmpeg 7.1.6 core, compiled
with Emscripten 3.1.61. The generated core reports LGPL 2.1 or later.
GPL and nonfree components are disabled. Linked external audio libraries are
LAME, Ogg, Vorbis, Opus, and zlib; their respective license terms also apply.
The JavaScript wrapper @ffmpeg/ffmpeg is a separate package.

- Complete engine source (audio-lab-engine-sources-<version>.tar.gz): https://github.com/Bloomy52/audio-lab/releases
- Audio Lab patches and build configuration: https://github.com/Bloomy52/audio-lab/tree/v0.8.0/vendor/ffmpeg
- FFmpeg source: https://github.com/FFmpeg/FFmpeg/tree/bfc1195a2bc9b3d88cd4d1fddfb23193a6ef08ee
- LAME source: https://github.com/ffmpegwasm/lame/tree/2badea1974ae36cb8312afe99cff1e6b3b5decee
- WASM bindings source: https://github.com/ffmpegwasm/ffmpeg.wasm/tree/f876f907c7e9b9bf51d4ed0b913a855a63ae63fc
- FFmpeg licensing: https://ffmpeg.org/legal.html
