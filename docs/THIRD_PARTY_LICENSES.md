# Third-party license record

Audit date: 2026-12-25. This file records the video-rendering stack used by Y3D Production Studio. Recheck package versions and license texts whenever Remotion or Mediabunny packages are upgraded.

## Remotion packages

- `remotion@4.0.550`, `@remotion/player@4.0.550`, `@remotion/three@4.0.550`, `@remotion/web-renderer@4.0.550`, and `@remotion/media@4.0.550` are Remotion packages. The project owner approved use under the individual Remotion Free License.
- Keep all `remotion` and `@remotion/*` package versions aligned. Do not assume the Free License applies if the project's ownership, operator, revenue, usage, or distribution circumstances change; check Remotion's current license terms before such a change.
- The browser renderer sends a render telemetry event according to Remotion's documentation. Keep that behavior disclosed and do not claim that rendering is telemetry-free.
- License reference: https://www.remotion.dev/license
- Package references: https://www.npmjs.com/package/@remotion/web-renderer/v/4.0.550 and https://www.npmjs.com/package/@remotion/media/v/4.0.550

## Mediabunny and encoder extensions

- `mediabunny` and the `@mediabunny/*` encoder extensions used by the browser renderer are distributed under MPL-2.0.
- MPL-2.0 is file-level weak copyleft. The project may use the packages without relicensing unrelated Y3D files, but if it modifies and distributes MPL-covered source files, those modified files must be made available under MPL-2.0 and required notices must be preserved.
- The AAC encoder extension is MPL-2.0; its embedded FFmpeg AAC encoder is LGPL-2.1-or-later. Preserve the applicable notices and source-offer/source-availability obligations for the embedded LGPL component when distributing the corresponding binary.
- The MP3 encoder extension is MPL-2.0 and uses the LGPL-licensed LAME encoder. The FLAC encoder extension is MPL-2.0 and uses libFLAC under BSD-3-Clause. Preserve the upstream notices and license texts.
- License references: https://www.npmjs.com/package/mediabunny and https://www.npmjs.com/package/@mediabunny/aac-encoder
- Upstream project: https://github.com/Vanilagy/mediabunny

## Explicitly excluded

- `@ffmpeg/core` is GPL-2.0-or-later and is not part of the approved Y3D export stack. Do not add it unless the owner separately approves a GPL licensing change.
- No paid encoder, hosted rendering service, paid asset, or paid API may be introduced.

## Distribution checklist

1. Recheck exact installed package versions with `npm ls` before release.
2. Preserve third-party license and copyright notices in distributed builds.
3. Do not modify MPL-covered package source in place. If a modification becomes necessary, keep it in a clearly identified source file and publish that modified file under MPL-2.0 when distributed.
4. Re-evaluate the Remotion Free License if the project owner, operator, usage, monetization, or distribution model changes.
5. Record any license/version changes in `DECISIONS.md` and this file.