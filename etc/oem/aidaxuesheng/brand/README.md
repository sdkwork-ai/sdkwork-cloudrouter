# aidaxuesheng OEM brand artwork

This directory carries the AI学伴 brand mark for the `aidaxuesheng` OEM build. The build is selected
only by `--oem-domain aidaxuesheng.com` (or `SDKWORK_OEM_DOMAIN=aidaxuesheng.com`); its generated
profile records the binding key as provenance (`SDKWORK_OEM=aidaxuesheng`, or
`VITE_SDKWORK_OEM=aidaxuesheng` for Vite surfaces), which also keys this brand directory. The
artwork is emitted over the Cloud Router PC/H5 fallback at build time.

Source: `D:\sdkwork-space\sdkwork-daxuedazi\apps\desktop\build\icon.png` — the canonical AI学伴
mascot raster shipped by the `sdkwork-daxuedazi` desktop application.

| File | Derivation |
| --- | --- |
| `logo.png` (128×128 RGBA) | source resized with Lanczos, transparent rounded corners kept |
| `favicon-32.png` (32×32 RGBA) | source resized with Lanczos |
| `favicon-16.png` (16×16 RGBA) | source resized with Lanczos |
| `favicon.ico` (16/32/48) | source resized to each ICO size |
| `apple-touch-icon.png` (180×180 RGB) | source resized, composited on white so it is opaque |

To refresh the set, re-derive these files from the same donor raster with Pillow (`Image.resize`
using `Image.LANCZOS`; flatten the touch icon on white), keeping the file names and sizes above.
