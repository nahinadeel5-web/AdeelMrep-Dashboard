# Adeel · Insight Workspace

A browser-based Excel analytics workspace. Upload an .xlsx, .xls, or .csv workbook and generate an interactive overview from the columns and values found in that file.

## Features
- Reads the first worksheet and detects a header row and available fields.
- Automatically identifies numeric, date-like, and categorical columns.
- Builds record activity and category distribution charts when suitable fields exist.
- Filters categorical fields and searches across all columns.
- Exports the filtered records as an Excel workbook.
- Saves, reopens, and deletes dashboard snapshots in the current browser's local storage.
- Responsive interface with no server-side upload of workbook contents.

## Run locally
```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Deploy
Import this repository into Vercel and keep the framework preset as Next.js. No environment variables are required for the current browser-local version.

## Data and privacy
Workbook contents are processed in the browser. Saved dashboards use this browser's local storage, so they do not sync across devices or users. Do not commit real business workbooks or sensitive customer/employee data to this public repository.

## Current limitations
- The first worksheet is analysed; multi-sheet selection is not yet implemented.
- Header detection is heuristic and may need adjustment for workbooks with title blocks or merged headers.
- Saved dashboards are local to one browser/device. A database-backed account library can be added for shared, cross-device access.
- Charts are selected automatically from detected fields; the app does not infer business-specific definitions for every numeric metric.
