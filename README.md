# QA Mock Studio — Playwright Automation Suite

End-to-end automated tests in **Playwright + TypeScript** using the **Page Object Model (POM)** pattern for **QA Mock Studio** (`qa-mock-studio-web`).

## Test Coverage

Every module covers **Positive**, **Negative**, and **Edge / Boundary** scenarios:

- **Mock Data** (`tests/mock-data.spec.ts`): TH / EN / Mixed generation, Mod 11 Thai ID checksum, exact & range character lengths (`codeUnits` vs `graphemes`), word-safe cutting, seed determinism, JSON/CSV exports (UTF-8 BOM), invalid count/length errors, 1-char edge cases.
- **Mock Image** (`tests/mock-image.spec.ts`): `600×600` PNG / JPEG / WebP / SVG dimension & magic-byte checks, presets, styles, Thai overlay text, exact target file size (`500 KB`, `200 KB`), `151 MB` & `150.1 MB` rejection, `150 MB` boundary acceptance, `1×1 px` & wide aspect ratio edge cases.
- **Mock File** (`tests/mock-file.spec.ts`): Real downloaded file verification using `pdf-lib`, `exceljs`, and `jszip` for PDF page count + target size, Word `.docx` page breaks + target size, Excel `.xlsx` sheet/row counts + leading-zero phone & 13-digit Thai ID preserved as Text, `151 MB` & `150.1 MB` rejection, `150 MB` boundary PDF verification.
- **Navigation & State** (`tests/navigation-and-state.spec.ts`): Tab isolation & preserved state across all 3 tabs.

## Running Tests

```bash
npm install
npx playwright install chromium

# Point to local preview server (default: http://127.0.0.1:4173)
npm test

# Point to deployed Vercel URL
BASE_URL=https://your-app.vercel.app npm test

# View HTML report
npm run test:report
```
