# DocuCheck

DocuCheck is a single-workspace business document verification MVP. Its fictional Northstar Trading workspace includes sample PDFs and a completed verification. Use **Documents → Demo files** to download the PDFs and try a fresh upload.

## Run locally

Use Node.js 24 or newer. Install Poppler (`pdftotext` and `pdftoppm`) and Tesseract. For Russian OCR, install both the English and Russian Tesseract models and set `DOCUCHECK_OCR_LANGS=eng+rus`. Alternatively, put both `eng.traineddata` and `rus.traineddata` in `data/tess/` for automatic detection.

```sh
npm ci
npm run dev
```

Open the app on port 3000. For a local-only production build, use `npm run build` followed by `npm run start -- --hostname 127.0.0.1`. Keep the app behind owner-only access or an authenticated reverse proxy. This single-workspace version has no in-app authentication or user roles.

## Verification

The sample purchase order, invoice and delivery note should produce exactly these three issues:

- The invoice unit price is 300 KZT above the purchase order.
- The invoice total is 30,000 KZT above the purchase order.
- The delivery quantity is 10 boxes short.

Open an included document to confirm a field or save a correction. Change the delivery quantity to 100 as an extraction correction, rerun the same report, and only the two invoice discrepancies remain. Export the report as PDF or CSV.

## Processing and storage

Next.js API routes save originals outside the public directory and persist typed documents, reports and suppliers in SQLite. `DOCUCHECK_DATA_DIR` sets the private data directory. Poppler reads embedded PDF text. Images and PDFs without readable text go through Tesseract. Scanned PDF OCR processes up to ten pages. Source highlights are available for image uploads and the first scanned PDF page. English and Russian label dictionaries map recognized text into structured fields. Line extraction supports delimited rows and a fixed column order. Other layouts can require manual fields and line entry.

Financial comparisons use Decimal.js. The app preserves original extracted values and records corrections. This MVP has no legal validation, hosted object storage, or accounting integration.

## Static build (GitHub Pages)

`npm run build:static` writes a server-free version to `dist/`. It runs entirely in the browser: documents, reports and suppliers are kept in IndexedDB on the visitor's device, PDF text is read with pdf.js and OCR runs with tesseract.js. Nothing is uploaded to a server. The `gh-pages` branch holds the built site.
