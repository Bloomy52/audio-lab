# Video rejection fixture

video-with-audio.mp4 is generated test media: one second of black 32x32
MPEG-4 video and a 440 Hz AAC tone. It verifies rejection of video input
without requiring the audio-only WASM core to encode video.

Generate with native FFmpeg:

```bash
ffmpeg -f lavfi -i color=c=black:s=32x32:r=1:d=1 \
  -f lavfi -i sine=frequency=440:duration=1 \
  -c:v mpeg4 -c:a aac -shortest tests/fixtures/video-with-audio.mp4
```
