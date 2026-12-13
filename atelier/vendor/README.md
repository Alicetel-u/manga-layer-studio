# Offline MP4 dependencies

Unmodified browser bundles from the official npm distributions, version 1.66.7:

- `mediabunny.js`: [Mediabunny package and corresponding source](https://registry.npmjs.org/mediabunny/-/mediabunny-1.66.7.tgz), `dist/bundles/mediabunny.min.cjs`, MPL-2.0.
- `mediabunny-aac-encoder.js`: [AAC encoder package and corresponding source](https://registry.npmjs.org/@mediabunny/aac-encoder/-/aac-encoder-1.66.7.tgz), `dist/bundles/mediabunny-aac-encoder.min.js`, MPL-2.0. This optional fallback includes an LGPL-2.1-or-later FFmpeg build. [Corresponding unmodified FFmpeg source](https://github.com/FFmpeg/FFmpeg/archive/60a2818f76dcd1fee3155b1791304af104a0fc1b.tar.gz) and [the extension's exact build instructions and provenance](https://github.com/Vanilagy/mediabunny/blob/v1.66.7/packages/aac-encoder/README.md) are available upstream.

The license texts are included here. Replace either bundle with your own compatible build and run `python atelier/build.py` to regenerate the standalone HTML. The app unpacks the bundles on demand; encoding does not fetch them or upload project data.
