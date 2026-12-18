# Verity demo video

Remotion project for the 2:50 demo video (Apps for Business Teams story).

- `src/script.ts`: scenes, narration text (used for captions) and voice files.
- `src/Video.tsx`: the scenes; `src/ui.tsx`: shared pieces (screenshots with camera moves, captions, pills).
- `public/shots/`: screenshots from the clean test site; `public/audio/`: ElevenLabs voice (`vo01`–`vo15`), music and sound effects.

Render and bring the audio to -14 LUFS (Remotion's bundled ffmpeg has `loudnorm`):

```sh
npm install
npx remotion render Verity out/verity.mp4
FF=node_modules/@remotion/compositor-win32-x64-msvc/ffmpeg.exe   # or the ffmpeg on your PATH
$FF -i out/verity.mp4 -c:v copy -af loudnorm=I=-14:TP=-1.5:LRA=11 -c:a aac -b:a 192k -movflags +faststart out/verity-final.mp4
```

`node stills.mjs <frame> ...` renders single frames to `out/` for checking.
