# YouTube Playables validation

The editor loads the official SDK before the application entry point in `index.html`. The adapter covers readiness notifications, cloud save/load, audio settings, and pause/resume.

## Implemented integration rules

- The runtime waits for `loadData()` before enabling the game and before allowing SDK saves.
- `firstFrameReady()` is sent after the first rendered frame; `gameReady()` follows once the editor is interactive.
- SDK saves are validated as well-formed UTF-16 and limited to 3 MiB. The editor caps embedded raw assets at 1.5 MiB before base64 encoding for cloud project saves; larger projects remain available through local project export.
- The exported runtime periodically saves progress every 30 seconds and immediately stops the game loop, input, and audio on pause before attempting a best-effort final flush. Normal cloud saves are limited to 3 MiB; final pause flushes are conservatively limited to 64 KiB.
- The resume callback re-enables input, resumes audio, and restarts the loop. The exported runtime does not use the Page Visibility API; it relies on the SDK pause/resume callbacks.
- Audio is initialized from `isAudioEnabled()` and updated through `onAudioEnabledChange()`.
- Browser local-storage fallback is used only when the SDK is not running in the Playables environment.
- The standalone game exporter embeds image/audio assets and enforces the 30 MiB individual HTML file limit. CI includes the HTML entry point plus eagerly loaded JavaScript/CSS in its initial-size estimate, enforces the 30 MiB per-file and 250 MiB total limits, checks the 8,000-file ceiling and allowed filename characters, and reports the 15 MiB initial-bundle and 512 KiB per-file recommendations.

## Required external verification

The SDK is a no-op during ordinary local browser development. Unit tests and the repository CI therefore do not replace platform testing.

Before submitting a playable build:

1. Build with `npm run build` and inspect the generated bundle sizes.
2. Serve the production build over HTTPS or use the supported Playables test environment.
3. Run the official YouTube Playables SDK Test Suite and resolve every reported failure.
4. Verify first-frame/readiness timing, save/load compatibility, pause/resume, mute changes, input behavior, mobile WebView behavior, the under-five-second load target, initial bundle size (under 30 MiB mandatory; under 15 MiB recommended), total bundle size (under 250 MiB), individual file size (under 30 MiB), file count (at most 8,000), and filename restrictions.
5. Test the final packaged game, not only the editor preview.

The engine repository's CI does not certify a game on YouTube. The official SDK test suite and platform certification remain required for each actual game built with Nova Engine.

## Relevant Google documentation

- [Playables SDK reference](https://developers.google.com/youtube/gaming/playables/reference/sdk)
- [Getting started](https://developers.google.com/youtube/gaming/playables/reference/getting_started)
- [Integration requirements](https://developers.google.com/youtube/gaming/playables/certification/requirements_integration)
- [Stability and performance requirements](https://developers.google.com/youtube/gaming/playables/certification/requirements_stability)
