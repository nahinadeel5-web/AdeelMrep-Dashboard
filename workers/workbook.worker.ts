import * as XLSX from "xlsx";

type CellValue = string | number | boolean | null;
type Row = Record<string, CellValue>;
type ParsedSheet = { name: string; columns: string[]; rows: Row[] };

const clean = (value: unknown) => value === null || value === undefined ? "" : String(value).trim();

function detectHeader(matrix: unknown[][]): number {
  const candidates = matrix.slice(0, 80).map((row, index) => {
    const values = row.map(clean).filter(Boolean);
    const unique = new Set(values.map(value => value.toLowerCase())).size;
    const text = values.filter(value => Number.isNaN(Number(value.replace(/,/g, "")))).length;
    const nextRows = matrix.slice(index + 1, index + 5);
    const nextFilled = nextRows.reduce((total, next) => total + next.filter(value => clean(value) !== "").length, 0) / Math.max(1, nextRows.length);
    const density = values.length / Math.max(1, row.length);
    const score = values.length * 2 + unique * 1.8 + (values.length ? text / values.length : 0) * 8 + Math.min(nextFilled, values.length * 2) * 0.2 + density * 2;
    return { index, count: values.length, score };
  }).filter(candidate => candidate.count >= 2);
  return candidates.sort((a, b) => b.score - a.score || b.count - a.count || a.index - b.index)[0]?.index ?? -1;
}

function parseSheet(name: string, worksheet: XLSX.WorkSheet): ParsedSheet | null {
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(worksheet, { header: 1, defval: "", raw: true, blankrows: false });
  const headerIndex = detectHeader(matrix);
  if (headerIndex < 0) return null;
  const headerRow = matrix[headerIndex] ?? [];
  const seen = new Map<string, number>();
  const columns = headerRow.map((value, index) => {
    const base = clean(value) || "Column " + (index + 1);
    const count = (seen.get(base) ?? 0) + 1;
    seen.set(base, count);
    return count === 1 ? base : base + " (" + count + ")";
  });
  const rows: Row[] = [];
  for (const source of matrix.slice(headerIndex + 1)) {
    const row: Row = {};
    columns.forEach((column, index) => {
      const value = source[index];
      if (value instanceof Date && !Number.isNaN(value.getTime())) row[column] = value.toISOString().slice(0, 10);
      else if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") row[column] = value;
      else row[column] = null;
    });
    const nonEmpty = Object.values(row).some(value => clean(value) !== "");
    const repeatedHeader = columns.every((column, index) => clean(row[column]).toLowerCase() === clean(headerRow[index]).toLowerCase());
    if (nonEmpty && !repeatedHeader) rows.push(row);
  }
  return rows.length ? { name, columns, rows } : null;
}

self.onmessage = (event: MessageEvent<{ buffer: ArrayBuffer }>) => {
  try {
    const workbook = XLSX.read(event.data.buffer, { type: "array", cellDates: true, dense: true });
    const sheets: ParsedSheet[] = [];
    const names = workbook.SheetNames;
    if (!names.length) throw new Error("No worksheets were found in this file.");
    for (let index = 0; index < names.length; index++) {
      const name = names[index];
      const worksheet = workbook.Sheets[name];
      if (worksheet) {
        const parsed = parseSheet(name, worksheet);
        if (parsed) sheets.push(parsed);
      }
      self.postMessage({ type: "progress", value: Math.round(((index + 1) / names.length) * 95) });
    }
    if (!sheets.length) throw new Error("No usable data tables were found. Make sure your sheet has a header row and records underneath it.");
    sheets.sort((a, b) => b.rows.length - a.rows.length);
    self.postMessage({ type: "done", sheets });
  } catch (error) {
    self.postMessage({ type: "error", message: error instanceof Error ? error.message : "Could not read this workbook." });
  }
};