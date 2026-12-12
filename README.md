# Morph

**Lightweight, offline-first Windows desktop file converter** with native Windows File Explorer right-click integration and a built-in file browser.

No cloud uploads, no browser tabs, no file size limits.

---

## Features (Batch 1 — `v0.1.0-beta.1`)

- **Windows File Explorer Right-Click Menu**: Enable *"Convert with Morph..."* in **Settings** (per-user Registry under `HKCU`, no admin rights required) for instant 1-click conversions.
- **Built-in Desktop File Browser**: Browse Quick Access folders and local drives, filter by category (`All`, `Documents`, `Images`), multi-select files, or drag-and-drop directly into the app.
- **Customizable Output Folder**: Defaults to a `./converted/` subfolder next to each source file (with collision-safe naming like `file (1).pdf`), or choose any custom output directory from the bottom bar or Settings.
- **High-Accuracy Local Engines**:
  - **Documents**:
    - `DOCX`, `DOC`, `RTF`, `TXT`, `HTML` ↔ `PDF`, `DOCX`, `RTF`, `TXT`, `HTML` (via Microsoft Word COM)
    - `PDF` → `DOCX` (headless `pdf2docx` / PyMuPDF with automatic Word COM fallback)
    - `XLSX`, `XLS` → `PDF` (via Microsoft Excel COM)
    - `PPTX`, `PPT` → `PDF` (via Microsoft PowerPoint COM)
    - `MD` → `HTML`, `TXT` (via `marked`)
  - **Images**:
    - `PNG`, `JPG`, `WEBP`, `AVIF`, `GIF`, `BMP`, `TIFF`, `SVG` → `PNG`, `JPG`, `WEBP`, `AVIF`, `TIFF`, `PDF` (via `sharp` + `pdf-lib`)
- **Concurrent Job Queue**: Image & markup conversions run in parallel (up to 4 workers), while Office COM jobs run serially for maximum stability.

---

## Roadmap

- **Batch 1 (Current — Beta)**: Documents & Images, File Explorer context menu, custom output folder.
- **Batch 2 (Planned)**: Audio & Video (`MP4`, `MKV`, `MOV`, `WEBM`, `MP3`, `WAV`, `FLAC`, `GIF` via FFmpeg) and Data/Spreadsheets (`CSV ↔ XLSX ↔ JSON`).

---

## Requirements (Windows)

- **Windows 10 / 11 (x64)**
- **Microsoft Office** (Word / Excel / PowerPoint) for Office → PDF conversions
- **Python 3.10+ with `pdf2docx`** (`pip install pdf2docx`) for ultra-fast headless `PDF → DOCX` conversion

---

## Development

```powershell
# Install dependencies
npm install

# Run in development mode (Vite + Electron)
npm run dev

# Build Electron & renderer
npm run build

# Run automated tests (Vitest)
npm test

# Package Windows installer (NSIS) & portable .exe
npm run package
```

---

## License

MIT
