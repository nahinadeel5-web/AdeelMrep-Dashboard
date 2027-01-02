"use client";

import { useMemo, useRef, useState } from "react";
import {
  Activity, ArrowDownToLine, BarChart3, CalendarDays, CheckCircle2, ChevronDown,
  Database, FileSpreadsheet, Filter, Layers3, Search, Sparkles, Table2,
  TrendingUp, UploadCloud, Users, X
} from "lucide-react";
import {
  Bar, BarChart, CartesianGrid, Cell, ComposedChart, Line, LineChart,
  Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis
} from "recharts";

type CellValue = string | number | boolean | null;
type Row = Record<string, CellValue>;
type SheetData = { name: string; columns: string[]; rows: Row[] };
type ParsedWorkbook = { sheets: SheetData[] };

const COLORS = ["#0b8f83", "#4c78a8", "#e39a50", "#7c8fbd", "#80a99d", "#bd8b9c", "#9aabbd"];
const clean = (value: unknown) => value === null || value === undefined ? "" : String(value).trim();
const normalise = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const format = (value: number) => new Intl.NumberFormat("en", { maximumFractionDigits: 1 }).format(value);

function numeric(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value !== "string") return null;
  let text = value.trim();
  if (!text) return null;
  const negative = /^\(.*\)$/.test(text);
  text = text.replace(/[,$£€¥₹%\s()]/g, "");
  if (!/^-?\d+(\.\d+)?$/.test(text)) return null;
  const parsed = Number(text);
  return Number.isFinite(parsed) ? (negative ? -Math.abs(parsed) : parsed) : null;
}

function dateKey(value: unknown): string {
  const text = clean(value);
  if (!text) return "";
  if (/^\d{4}[-/]\d{1,2}[-/]\d{1,2}/.test(text)) {
    const parts = text.slice(0, 10).split(/[-/]/).map(Number);
    return parts.length === 3 ? [parts[0], String(parts[1]).padStart(2, "0"), String(parts[2]).padStart(2, "0")].join("-") : "";
  }
  const dmy = text.match(/^(\d{1,2})[/. -](\d{1,2})[/. -](\d{2,4})$/);
  if (dmy) {
    const day = Number(dmy[1]), month = Number(dmy[2]), year = Number(dmy[3].length === 2 ? "20" + dmy[3] : dmy[3]);
    if (day <= 31 && month <= 12) return [year, String(month).padStart(2, "0"), String(day).padStart(2, "0")].join("-");
  }
  const parsed = new Date(text);
  if (!Number.isNaN(parsed.getTime()) && text.length >= 6) {
    return [parsed.getFullYear(), String(parsed.getMonth() + 1).padStart(2, "0"), String(parsed.getDate()).padStart(2, "0")].join("-");
  }
  const monthYear = text.match(/^([A-Za-z]{3,9})[ ,/-]+(\d{4})$/);
  if (monthYear) {
    const month = new Date(monthYear[1] + " 1, 2000").getMonth() + 1;
    if (month > 0) return monthYear[2] + "-" + String(month).padStart(2, "0") + "-01";
  }
  return "";
}

function shortPeriod(value: string) {
  const match = value.match(/^(\d{4})-(\d{2})/);
  if (!match) return value;
  return new Date(Number(match[1]), Number(match[2]) - 1, 1).toLocaleDateString("en", { month: "short", year: "2-digit" });
}

function scoreName(name: string, terms: string[]) {
  const field = normalise(name);
  return terms.reduce((score, term) => score + (field.includes(term) ? 1 : 0), 0);
}

function Panel({ title, subtitle, action, children }: { title: string; subtitle?: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="panel">
      <div className="panel-heading">
        <div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>
        {action}
      </div>
      {children}
    </section>
  );
}

function MetricCard({ label, value, note, icon, primary = false }: { label: string; value: string; note: string; icon: React.ReactNode; primary?: boolean }) {
  return (
    <article className={"metric-card" + (primary ? " metric-primary" : "")}>
      <div className="metric-top"><span>{label}</span><i>{icon}</i></div>
      <strong>{value}</strong>
      <small>{note}</small>
    </article>
  );
}

const tooltipStyle = { border: "1px solid #dfe7ed", borderRadius: 10, boxShadow: "0 10px 30px #10263e18", fontSize: 12, background: "#fff" };
const tickStyle = { fontSize: 10, fill: "#738395" };

function exportCSV(fileName: string, columns: string[], rows: Row[]) {
  const quote = (value: unknown) => '"' + clean(value).replace(/"/g, '""') + '"';
  const csv = [columns, ...rows.map(row => columns.map(column => clean(row[column])))].map(line => line.map(quote).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = (fileName.replace(/\.[^.]+$/, "") || "dashboard-data") + ".csv";
  anchor.click();
  URL.revokeObjectURL(url);
}

function exportDashboard(fileName: string, columns: string[], rows: Row[], metric: string, dimension: string, dateColumn: string) {
  const payload = JSON.stringify({ fileName, columns, rows, metric, dimension, dateColumn }).replace(/</g, "\\u003c");
  const html = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Interactive dashboard</title><style>' +
    '*{box-sizing:border-box}body{margin:0;background:#f2f5f8;color:#172b43;font:14px Arial,sans-serif;font-variant-numeric:tabular-nums}header{background:#10263e;color:#fff;padding:24px max(3%,calc((100% - 1240px)/2))}header small{color:#b8cad9;text-transform:uppercase;letter-spacing:.13em;font-size:10px}h1{margin:7px 0;font-size:27px}main{max-width:1240px;width:94%;margin:24px auto 50px}.filters,.card{background:#fff;border:1px solid #e0e7ee;border-radius:14px;padding:17px;margin-bottom:15px;box-shadow:0 4px 16px #10263e09}.filters{display:flex;flex-wrap:wrap;gap:12px;align-items:end}.filters label{display:grid;gap:6px;color:#6c7d8f;font-size:10px;text-transform:uppercase;font-weight:bold}.filters input,.filters select{height:36px;min-width:190px;border:1px solid #dce4eb;border-radius:8px;padding:0 10px;color:#172b43;background:white}.kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:13px}.kpi{background:white;border:1px solid #e0e7ee;border-radius:13px;padding:17px;min-width:0}.kpi:first-child{background:#0c5960;color:white}.kpi small{display:block;color:#718194;font-size:11px}.kpi:first-child small{color:#c6e8e5}.kpi b{display:block;font-size:25px;margin-top:12px;overflow-wrap:anywhere}.grid{display:grid;grid-template-columns:1.4fr 1fr;gap:15px}.card h2{margin:0 0 5px;font-size:16px}.muted{color:#728296;font-size:11px;margin:0 0 13px}.chart{width:100%;height:300px}.chart svg{width:100%;height:100%}table{width:100%;border-collapse:collapse;font-size:11px;white-space:nowrap}th,td{text-align:left;padding:10px 12px;border-bottom:1px solid #edf1f5}th{background:#f5f8fb;color:#64778a;font-size:9px;text-transform:uppercase}tbody tr:nth-child(even){background:#fafcfd}.table-wrap{overflow:auto}.empty{padding:35px;text-align:center;color:#718194}@media(max-width:800px){.kpis{grid-template-columns:repeat(2,1fr)}.grid{grid-template-columns:1fr}}@media(max-width:520px){.kpis{grid-template-columns:1fr 1fr}.kpi b{font-size:20px}}' +
    '</style></head><body><header><small>Workbook dashboard · interactive report</small><h1 id="title"></h1><div id="subtitle" style="color:#c8d7e4;font-size:12px"></div></header><main><div class="filters"><label>Search records<input id="search" type="search" placeholder="Search all columns"></label><label id="groupFilterLabel">Filter group<select id="groupFilter"><option value="">All</option></select></label><label id="dateFilterLabel">Filter period<select id="dateFilter"><option value="">All</option></select></label></div><div class="kpis"><div class="kpi"><small>Records</small><b id="records">0</b></div><div class="kpi"><small id="totalLabel">Total</small><b id="total">—</b></div><div class="kpi"><small id="averageLabel">Average</small><b id="average">—</b></div><div class="kpi"><small id="groupsLabel">Groups</small><b id="groups">—</b></div></div><div class="grid"><section class="card"><h2 id="chartTitle">Performance trend</h2><p class="muted" id="chartNote">Based on the selected measure</p><div class="chart" id="chart"></div></section><section class="card"><h2>Breakdown</h2><p class="muted" id="breakdownNote">Share by category</p><div id="breakdown"></div></section></div><section class="card"><h2>Data detail</h2><p class="muted" id="rowCount"></p><div class="table-wrap"><table><thead id="thead"></thead><tbody id="tbody"></tbody></table></div></section></main><script>const D=' + payload + ';const $=id=>document.getElementById(id);const clean=v=>v===null||v===undefined?"":String(v).trim();const num=v=>{if(typeof v==="number"&&Number.isFinite(v))return v;if(typeof v!=="string")return null;let s=v.trim().replace(/[,$£€¥₹%\\s]/g,"");if(!/^-?\\d+(\\.\\d+)?$/.test(s))return null;return Number(s)};const fmt=n=>Number(n||0).toLocaleString(undefined,{maximumFractionDigits:1});const esc=s=>clean(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",\'"\':"&quot;"}[c]));const months=v=>{const m=String(v).match(/^(\\d{4})-(\\d{2})/);return m?new Date(Number(m[1]),Number(m[2])-1,1).toLocaleDateString("en",{month:"short",year:"2-digit"}):String(v)};const unique=(a)=>Array.from(new Set(a.filter(Boolean)));const group=D.dimension,date=D.dateColumn,metric=D.metric;const filterGroup=$("groupFilter"),filterDate=$("dateFilter");function fill(select,values){unique(values).sort((a,b)=>String(a).localeCompare(String(b),undefined,{numeric:true})).forEach(v=>{const o=document.createElement("option");o.value=v;o.textContent=v;select.appendChild(o)})}if(group){fill(filterGroup,D.rows.map(r=>clean(r[group])))}else{$("groupFilterLabel").style.display="none"}if(date){fill(filterDate,D.rows.map(r=>{const v=clean(r[date]);return v.length>=7?v.slice(0,7):v}))}else{$("dateFilterLabel").style.display="none"}$("title").textContent=D.fileName||"Workbook dashboard";$("subtitle").textContent=D.rows.length.toLocaleString()+" records · "+D.columns.length+" fields";function render(){const q=$("search").value.toLowerCase(),g=filterGroup.value,t=filterDate.value;const rows=D.rows.filter(r=>(!g||clean(r[group])===g)&&(!t||clean(r[date]).slice(0,7)===t)&&(!q||D.columns.some(c=>clean(r[c]).toLowerCase().includes(q))));const vals=metric?rows.map(r=>num(r[metric])).filter(v=>v!==null):[];const total=vals.reduce((a,b)=>a+b,0);$("records").textContent=fmt(rows.length);$("totalLabel").textContent=metric?"Total · "+metric:"Numeric fields";$("total").textContent=metric?fmt(total):"—";$("averageLabel").textContent=metric?"Average · "+metric:"Fields";$("average").textContent=metric?fmt(total/Math.max(1,vals.length)):"—";$("groupsLabel").textContent=group?"Distinct · "+group:"Distinct dates";$("groups").textContent=group?fmt(unique(rows.map(r=>clean(r[group]))).length):date?fmt(unique(rows.map(r=>clean(r[date]).slice(0,7))).length):"—";const key=date||group,map=new Map();if(key)rows.forEach(r=>{const k=clean(r[key])||"Blank",v=metric?num(r[metric]):1,x=map.get(k)||{label:k,value:0};x.value+=v===null?0:v;map.set(k,x)});const data=Array.from(map.values()).sort((a,b)=>a.label.localeCompare(b.label,undefined,{numeric:true})).slice(-18);$("chartTitle").textContent=date?"Trend by "+date:group?"Comparison by "+group:"Workbook records";$("chartNote").textContent=metric?"Measure: "+metric:"Record count";if(data.length){const max=Math.max(1,...data.map(x=>x.value)),W=700,H=270,L=48,B=35,T=12,R=10,ph=H-B-T,pw=W-L-R,step=pw/data.length,bw=Math.min(34,step*.58);let svg=\'<svg viewBox="0 0 \'+W+\' \'+H+\'" role="img" aria-label="Dashboard chart"><line x1="\'+L+\'" y1="\'+(T+ph)+\'" x2="\'+(W-R)+\'" y2="\'+(T+ph)+\'" stroke="#dfe7ee"/>\';data.forEach((d,i)=>{const h=d.value/max*(ph-15),x=L+i*step+(step-bw)/2,y=T+ph-h;svg+=\'<rect x="\'+x+\'" y="\'+y+\'" width="\'+bw+\'" height="\'+Math.max(1,h)+\'" rx="4" fill="#0b8f83"><title>\'+esc(d.label)+": "+fmt(d.value)+\'</title></rect><text x="\'+(x+bw/2)+\'" y="\'+(H-9)+\'" text-anchor="middle" font-size="10" fill="#738395">\'+esc(date?months(d.label):d.label.slice(0,12))+\'</text>\'});svg+="</svg>";$("chart").innerHTML=svg}else{$("chart").innerHTML=\'<div class="empty">No date or category field is available for a chart.</div>\'}const dist=new Map();if(group)rows.forEach(r=>{const k=clean(r[group])||"Blank";dist.set(k,(dist.get(k)||0)+1)});const top=Array.from(dist.entries()).sort((a,b)=>b[1]-a[1]).slice(0,8);$("breakdownNote").textContent=group?"Record count by "+group:"No category field detected";$("breakdown").innerHTML=top.length?top.map((x,i)=>\'<div style="margin:13px 0"><div style="display:flex;justify-content:space-between;font-size:11px;margin-bottom:5px"><span>\'+esc(x[0])+\'</span><b>\'+fmt(x[1])+\'</b></div><div style="height:7px;background:#edf2f5;border-radius:8px;overflow:hidden"><div style="height:7px;width:\'+(x[1]/Math.max(1,top[0][1])*100)+\'%;background:\'+["#0b8f83","#4c78a8","#e39a50","#7c8fbd","#80a99d"][i%5]+\'"></div></div></div>\').join(""):\'<div class="empty">No category breakdown available.</div>\';$("rowCount").textContent="Showing "+Math.min(150,rows.length)+" of "+rows.length+" matching records";$("thead").innerHTML="<tr>"+D.columns.slice(0,14).map(c=>"<th>"+esc(c)+"</th>").join("")+"</tr>";$("tbody").innerHTML=rows.slice(0,150).map(r=>"<tr>"+D.columns.slice(0,14).map(c=>"<td>"+esc(r[c])+"</td>").join("")+"</tr>").join("")}["input","change"].forEach(evt=>{["search","groupFilter","dateFilter"].forEach(id=>$(id).addEventListener(evt,render))});render();</script></body></html>';
  const url = URL.createObjectURL(new Blob([html], { type: "text/html;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = (fileName.replace(/\.[^.]+$/, "") || "workbook") + "-dashboard.html";
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1200);
}

export default function Dashboard() {
  const input = useRef<HTMLInputElement>(null);
  const [sheets, setSheets] = useState<SheetData[]>([]);
  const [activeSheetName, setActiveSheetName] = useState("");
  const [fileName, setFileName] = useState("");
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [measureChoice, setMeasureChoice] = useState("");
  const [dimensionChoice, setDimensionChoice] = useState("");
  const [groupFilter, setGroupFilter] = useState("");
  const [periodFilter, setPeriodFilter] = useState("");
  const [page, setPage] = useState(0);
  const [pendingMerge, setPendingMerge] = useState<{ name: string; rows: Row[]; columns: string[] } | null>(null);

  const activeSheet = sheets.find(sheet => sheet.name === activeSheetName) || sheets[0];
  const rows = activeSheet?.rows || [];
  const columns = activeSheet?.columns || [];

  function parseWorkbook(file: File): Promise<ParsedWorkbook> {
    return new Promise((resolve, reject) => {
      const worker = new Worker(new URL("../workers/workbook.worker.ts", import.meta.url));
      worker.onmessage = (event: MessageEvent) => {
        if (event.data.type === "progress") { setProgress(event.data.value); return; }
        worker.terminate();
        if (event.data.type === "error") reject(new Error(event.data.message));
        else resolve({ sheets: event.data.sheets as SheetData[] });
      };
      worker.onerror = () => { worker.terminate(); reject(new Error("Workbook parsing stopped. Try a smaller file or close other browser tabs.")); };
      file.arrayBuffer().then(buffer => worker.postMessage({ buffer }, [buffer])).catch(error => { worker.terminate(); reject(error); });
    });
  }

  async function upload(file?: File) {
    if (!file) return;
    const allowed = /\.(xlsx|xls|xlsm|xlsb|csv|ods)$/i.test(file.name);
    if (!allowed) { setMessage("Please choose an Excel, CSV or OpenDocument spreadsheet file."); return; }
    if (file.size > 300 * 1024 * 1024) { setMessage("This file is larger than the 300 MB local-processing limit."); return; }
    setBusy(true); setProgress(0); setMessage("");
    try {
      const workbook = await parseWorkbook(file);
      if (!workbook.sheets.length) throw new Error("No usable worksheets were found.");
      const best = workbook.sheets[0];
      if (rows.length) {
        setPendingMerge({ name: best.name, rows: best.rows, columns: best.columns });
        setMessage("Choose whether to append this sheet to the current data or replace the dashboard.");
        setPendingFileName(file.name);
        setPendingSheets(workbook.sheets);
      } else {
        setSheets(workbook.sheets);
        setActiveSheetName(best.name);
        setFileName(file.name);
        setSearch(""); setMeasureChoice(""); setDimensionChoice(""); setGroupFilter(""); setPeriodFilter(""); setPage(0);
        setMessage("Dashboard generated from " + best.rows.length.toLocaleString() + " records across " + workbook.sheets.length + " usable worksheet(s).");
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not analyse this spreadsheet.");
    } finally {
      setBusy(false); setProgress(0);
      if (input.current) input.current.value = "";
    }
  }

  const [pendingFileName, setPendingFileName] = useState("");
  const [pendingSheets, setPendingSheets] = useState<SheetData[]>([]);

  function replaceWithPending() {
    if (!pendingSheets.length) return;
    setSheets(pendingSheets);
    setActiveSheetName(pendingSheets[0].name);
    setFileName(pendingFileName);
    setPendingMerge(null); setPendingSheets([]); setPendingFileName("");
    setSearch(""); setMeasureChoice(""); setDimensionChoice(""); setGroupFilter(""); setPeriodFilter(""); setPage(0);
    setMessage("Dashboard replaced with " + pendingSheets[0].rows.length.toLocaleString() + " records.");
  }

  function appendPending() {
    if (!pendingMerge || !activeSheet) return;
    const oldByName = new Map(columns.map(column => [normalise(column), column]));
    const mapping: Record<string, string> = {};
    const additions: string[] = [];
    pendingMerge.columns.forEach(column => {
      const existing = oldByName.get(normalise(column));
      mapping[column] = existing || column;
      if (!existing) additions.push(column);
    });
    const mergedColumns = [...columns, ...additions];
    const signature = (row: Row) => mergedColumns.map(column => clean(row[column]).toLowerCase()).join("|#|");
    const seen = new Set(rows.map(signature));
    const newRows: Row[] = [];
    let duplicates = 0;
    pendingMerge.rows.forEach(source => {
      const candidate: Row = {};
      pendingMerge.columns.forEach(column => { candidate[mapping[column]] = source[column] ?? null; });
      const key = signature(candidate);
      if (seen.has(key)) duplicates++;
      else { seen.add(key); newRows.push(candidate); }
    });
    const combined = { name: activeSheet.name + " + " + pendingFileName, columns: mergedColumns, rows: [...rows, ...newRows] };
    setSheets(current => [...current.filter(sheet => sheet.name !== activeSheet.name), combined]);
    setActiveSheetName(combined.name);
    setFileName(fileName + " + " + pendingFileName);
    setPendingMerge(null); setPendingSheets([]); setPendingFileName("");
    setSearch(""); setGroupFilter(""); setPeriodFilter(""); setPage(0);
    setMessage("Added " + newRows.length.toLocaleString() + " rows. Skipped " + duplicates.toLocaleString() + " exact duplicate rows.");
  }

  const numericStats = useMemo(() => columns.map(column => {
    const values = rows.map(row => numeric(row[column])).filter((value): value is number => value !== null);
    const unique = new Set(values).size;
    const ratio = values.length / Math.max(1, rows.filter(row => clean(row[column])).length);
    const suspicious = /(phone|mobile|postal|zip|account id|invoice id|record id|employee id|customer id|(^| )id$|code$)/i.test(column);
    return { column, values, unique, ratio, suspicious };
  }).filter(item => item.ratio >= 0.65 && item.unique > 1 && !(item.suspicious && item.unique / Math.max(1, item.values.length) > 0.45)), [columns, rows]);

  const numericColumns = numericStats.map(item => item.column);
  const dateColumn = useMemo(() => {
    const candidates = columns.map(column => {
      const count = rows.filter(row => dateKey(row[column])).length;
      const ratio = count / Math.max(1, rows.length);
      return { column, count, ratio, named: scoreName(column, ["date", "month", "period", "week", "day"]) };
    }).filter(item => item.ratio >= 0.55);
    return candidates.sort((a, b) => (b.named * 2 + b.ratio) - (a.named * 2 + a.ratio))[0]?.column || "";
  }, [columns, rows]);

  const dimensions = useMemo(() => columns.filter(column => {
    if (numericColumns.includes(column) || column === dateColumn) return false;
    const unique = new Set(rows.map(row => clean(row[column])).filter(Boolean)).size;
    const isTextBlob = rows.some(row => clean(row[column]).length > 180);
    return unique >= 2 && unique <= Math.max(500, Math.min(2000, rows.length * 0.85)) && !isTextBlob;
  }).sort((a, b) => {
    const score = (column: string) => scoreName(column, ["team", "region", "zone", "category", "product", "department", "status", "branch", "employee", "representative", "customer", "type", "channel"]);
    return score(b) - score(a);
  }), [columns, numericColumns, dateColumn, rows]);

  const defaultMeasure = useMemo(() => [...numericStats].sort((a, b) => {
    const preferred = (column: string) => scoreName(column, ["sales", "revenue", "amount", "actual", "completed", "quantity", "units", "volume", "total", "score", "profit", "cost", "value"]);
    const avoid = (column: string) => scoreName(column, ["target", "planned", "budget", "year", "month", "day", "sequence"]);
    return (preferred(b.column) * 3 - avoid(b.column)) - (preferred(a.column) * 3 - avoid(a.column));
  })[0]?.column || "", [numericStats]);

  const measure = numericColumns.includes(measureChoice) ? measureChoice : defaultMeasure;
  const dimension = dimensions.includes(dimensionChoice) ? dimensionChoice : dimensions[0] || "";
  const planColumn = numericColumns.find(column => /(planned|plan|target|scheduled|budget)/i.test(column)) || "";
  const actualColumn = numericColumns.find(column => /(completed|actual|achieved|done|delivered)/i.test(column) && column !== planColumn) || "";
  const criticalColumn = columns.find(column => /(critical|high risk|priority flag|is critical)/i.test(column)) || "";
  const criticalIsNumeric = numericColumns.includes(criticalColumn);
  const criticalRows = criticalColumn ? rows.filter(row => criticalIsNumeric ? (numeric(row[criticalColumn]) || 0) > 0 : /^(yes|true|1|critical|high|urgent)$/i.test(clean(row[criticalColumn]))) : [];
  const cpColumn = columns.find(column => /(last contact point|contact point|contactpoint|cp name|cp id)/i.test(column)) || "";
  const locationColumn = columns.find(column => /(location status|on off location|on location|off location|location type|local out)/i.test(column)) || "";
  const employeeColumn = columns.find(column => /(employee|staff|representative|sales rep|agent|officer|person)/i.test(column)) || "";
  const zoneColumn = columns.find(column => /(zone|region|territory|area|district)/i.test(column)) || "";

  const filteredRows = useMemo(() => rows.filter(row => {
    if (groupFilter && dimension && clean(row[dimension]) !== groupFilter) return false;
    if (periodFilter && dateColumn && (dateKey(row[dateColumn]).slice(0, 7) !== periodFilter)) return false;
    if (search && !columns.some(column => clean(row[column]).toLowerCase().includes(search.toLowerCase()))) return false;
    return true;
  }), [rows, columns, groupFilter, dimension, periodFilter, dateColumn, search]);

  const filteredCriticalRows = criticalColumn ? filteredRows.filter(row => criticalIsNumeric ? (numeric(row[criticalColumn]) || 0) > 0 : /^(yes|true|1|critical|high|urgent)$/i.test(clean(row[criticalColumn]))) : [];
  const criticalTotal = criticalIsNumeric ? filteredCriticalRows.reduce((sum, row) => sum + (numeric(row[criticalColumn]) || 0), 0) : filteredCriticalRows.length;
  const latestContactRows = cpColumn ? [...filteredRows].filter(row => clean(row[cpColumn])).sort((a, b) => (dateKey(b[dateColumn]) || "").localeCompare(dateKey(a[dateColumn]) || "")).slice(0, 15) : [];
  const locationBreakdown = locationColumn ? [...filteredCriticalRows.reduce((map, row) => { const key = clean(row[locationColumn]) || "Unspecified"; map.set(key, (map.get(key) || 0) + (criticalIsNumeric ? (numeric(row[criticalColumn]) || 0) : 1)); return map; }, new Map<string, number>())].map(([name, value]) => ({ name, value })) : [];
  const criticalDaily = dateColumn && locationColumn ? [...filteredCriticalRows.reduce((map, row) => { const day = dateKey(row[dateColumn]); if (!day) return map; const entry = map.get(day) || { day, on: 0, off: 0 }; const amount = criticalIsNumeric ? (numeric(row[criticalColumn]) || 0) : 1; if (/on location|on site|onsite/i.test(clean(row[locationColumn]))) entry.on += amount; else if (/off location|off site|offsite/i.test(clean(row[locationColumn]))) entry.off += amount; map.set(day, entry); return map; }, new Map<string, {day:string;on:number;off:number}>())].sort((a,b)=>a.day.localeCompare(b.day)).slice(-21) : [];
  const measureValues = filteredRows.map(row => numeric(row[measure])).filter((value): value is number => value !== null);
  const total = measureValues.reduce((sum, value) => sum + value, 0);
  const average = measureValues.length ? total / measureValues.length : 0;
  const distinctCount = dimension ? new Set(filteredRows.map(row => clean(row[dimension])).filter(Boolean)).size : 0;

  const trendData = useMemo(() => {
    if (!dateColumn) return [];
    const groups = new Map<string, { period: string; value: number; records: number }>();
    filteredRows.forEach(row => {
      const date = dateKey(row[dateColumn]);
      if (!date) return;
      const period = date.slice(0, 7);
      const entry = groups.get(period) || { period, value: 0, records: 0 };
      entry.records++;
      entry.value += measure ? numeric(row[measure]) || 0 : 1;
      groups.set(period, entry);
    });
    return [...groups.values()].sort((a, b) => a.period.localeCompare(b.period)).slice(-24);
  }, [filteredRows, dateColumn, measure]);

  const categoryData = useMemo(() => {
    if (!dimension) return [];
    const groups = new Map<string, { name: string; value: number; records: number }>();
    filteredRows.forEach(row => {
      const name = clean(row[dimension]) || "Blank";
      const entry = groups.get(name) || { name, value: 0, records: 0 };
      entry.records++;
      entry.value += measure ? numeric(row[measure]) || 0 : 1;
      groups.set(name, entry);
    });
    return [...groups.values()].sort((a, b) => b.value - a.value).slice(0, 12);
  }, [filteredRows, dimension, measure]);

  const distribution = useMemo(() => {
    if (!dimension) return [];
    const groups = new Map<string, number>();
    filteredRows.forEach(row => {
      const name = clean(row[dimension]) || "Blank";
      groups.set(name, (groups.get(name) || 0) + 1);
    });
    return [...groups.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 7);
  }, [filteredRows, dimension]);

  const comparisonData = useMemo(() => {
    if (!dimension || !planColumn || !actualColumn) return [];
    const groups = new Map<string, { name: string; planned: number; actual: number }>();
    filteredRows.forEach(row => {
      const name = clean(row[dimension]) || "Unassigned";
      const entry = groups.get(name) || { name, planned: 0, actual: 0 };
      entry.planned += numeric(row[planColumn]) || 0;
      entry.actual += numeric(row[actualColumn]) || 0;
      groups.set(name, entry);
    });
    return [...groups.values()].sort((a, b) => b.actual - a.actual).slice(0, 12);
  }, [filteredRows, dimension, planColumn, actualColumn]);

  const scorecard = useMemo(() => {
    if (!dateColumn || !planColumn || !actualColumn) return [];
    const groups = new Map<string, { month: string; records: number; planned: number; actual: number; attainment: number }>();
    filteredRows.forEach(row => {
      const date = dateKey(row[dateColumn]);
      if (!date) return;
      const month = date.slice(0, 7);
      const entry = groups.get(month) || { month, records: 0, planned: 0, actual: 0, attainment: 0 };
      entry.records++;
      entry.planned += numeric(row[planColumn]) || 0;
      entry.actual += numeric(row[actualColumn]) || 0;
      groups.set(month, entry);
    });
    return [...groups.values()].sort((a, b) => a.month.localeCompare(b.month)).map(item => ({ ...item, attainment: item.planned ? item.actual / item.planned * 100 : 0 }));
  }, [filteredRows, dateColumn, planColumn, actualColumn]);

  const missingCells = filteredRows.reduce((sum, row) => sum + columns.filter(column => !clean(row[column])).length, 0);
  const completeness = filteredRows.length && columns.length ? (1 - missingCells / (filteredRows.length * columns.length)) * 100 : 0;
  const topCategory = categoryData[0];

  const pageSize = 25;
  const pageCount = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const visibleRows = filteredRows.slice(page * pageSize, (page + 1) * pageSize);
  const filterOptions = dimension ? [...new Set(rows.map(row => clean(row[dimension])).filter(Boolean))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })) : [];
  const periodOptions = dateColumn ? [...new Set(rows.map(row => dateKey(row[dateColumn]).slice(0, 7)).filter(Boolean))].sort() : [];

  function clearFilters() {
    setGroupFilter(""); setPeriodFilter(""); setSearch(""); setPage(0);
  }

  return (
    <main className="dashboard-shell">
      <header className="dashboard-topbar">
        <div className="topbar-inner">
          <div className="brand">
            <span className="brand-icon"><BarChart3 size={19} /></span>
            <div><strong>Workbook Studio</strong><small>Automatic dashboard generator</small></div>
          </div>
          <div className="topbar-actions">
            {rows.length > 0 && <button className="button button-ghost" onClick={() => input.current?.click()}><UploadCloud size={15} /> Upload another file</button>}
            {rows.length > 0 && <button className="button button-light" onClick={() => exportDashboard(fileName, columns, filteredRows, measure, dimension, dateColumn)}><ArrowDownToLine size={15} /> Download dashboard</button>}
            <input ref={input} type="file" accept=".xlsx,.xls,.xlsm,.xlsb,.csv,.ods" className="hidden" onChange={event => upload(event.target.files?.[0])} />
          </div>
        </div>
      </header>

      {!rows.length ? (
        <section className="upload-home">
          <div className="upload-copy">
            <span className="eyebrow"><Sparkles size={13} /> TURN SPREADSHEETS INTO REPORTS</span>
            <h1>Your data deserves<br /><em>a better view.</em></h1>
            <p>Upload an Excel or CSV file. Workbook Studio finds the useful numbers, trends and comparisons, then builds a complete dashboard automatically.</p>
            <button className="button button-primary button-large" onClick={() => input.current?.click()} disabled={busy}><UploadCloud size={18} /> {busy ? "Reading workbook…" : "Upload spreadsheet"}</button>
            <div className="trust-row"><span><CheckCircle2 size={14} /> Free to use</span><span><CheckCircle2 size={14} /> Runs in your browser</span><span><CheckCircle2 size={14} /> No account required</span></div>
          </div>
          <div className="upload-preview">
            <div className="preview-top"><span className="preview-dot" /><span className="preview-dot" /><span className="preview-dot" /><small>YOUR REPORT PREVIEW</small></div>
            <div className="preview-kpis"><i /><i /><i /></div>
            <div className="preview-chart"><div className="preview-bars">{[36,55,43,72,61,88,67,96,76,100,82,91].map((height, index) => <span key={index} style={{ height: height + "%" }} />)}</div><div className="preview-line" /></div>
            <div className="preview-bottom"><i /><i /><i /><i /></div>
            <div className="preview-caption">KPIs · Trends · Comparisons · Insights</div>
          </div>
          <div className="upload-formats"><FileSpreadsheet size={17} /><span>Excel (.xlsx, .xls, .xlsm)</span><span>CSV</span><span>OpenDocument (.ods)</span><span>Up to 300 MB</span></div>
        </section>
      ) : (
        <div className="dashboard-content">
          <div className="report-heading">
            <div><div className="eyebrow">AUTOMATIC WORKBOOK REPORT</div><h1>{fileName.replace(/\.[^.]+$/, "") || "Your dashboard"}</h1><p>{format(rows.length)} records · {columns.length} fields · {activeSheet?.name || "Worksheet"}</p></div>
            <div className="heading-actions">
              {sheets.length > 1 && <label className="sheet-select"><Layers3 size={15} /><select value={activeSheet?.name || ""} onChange={event => { setActiveSheetName(event.target.value); setPage(0); clearFilters(); }} aria-label="Select worksheet">{sheets.map(sheet => <option key={sheet.name} value={sheet.name}>{sheet.name} · {format(sheet.rows.length)} rows</option>)}</select><ChevronDown size={13} /></label>}
              <button className="button button-outline" onClick={() => exportCSV(fileName, columns, filteredRows)}><ArrowDownToLine size={14} /> Export CSV</button>
            </div>
          </div>

          <section className="control-panel">
            <div className="control-title"><div><Filter size={16} /><strong>Explore your data</strong><small>Change the measure, grouping and filters. Every section updates together.</small></div><button className="text-button" onClick={clearFilters}>Reset filters</button></div>
            <div className="control-grid">
              <label><span>Measure</span><select value={measure} onChange={event => setMeasureChoice(event.target.value)}><option value="">Record count</option>{numericColumns.map(column => <option key={column} value={column}>{column}</option>)}</select></label>
              <label><span>Compare by</span><select value={dimension} onChange={event => setDimensionChoice(event.target.value)}><option value="">No grouping</option>{dimensions.map(column => <option key={column} value={column}>{column}</option>)}</select></label>
              {dimension && <label><span>Filter {dimension}</span><select value={groupFilter} onChange={event => { setGroupFilter(event.target.value); setPage(0); }}><option value="">All values</option>{filterOptions.map(value => <option key={value} value={value}>{value}</option>)}</select></label>}
              {dateColumn && <label><span>Filter period</span><select value={periodFilter} onChange={event => { setPeriodFilter(event.target.value); setPage(0); }}><option value="">All periods</option>{periodOptions.map(value => <option key={value} value={value}>{shortPeriod(value)}</option>)}</select></label>}
              <label className="search-control"><span>Search records</span><div><Search size={15} /><input value={search} onChange={event => { setSearch(event.target.value); setPage(0); }} placeholder="Search any column…" /></div></label>
            </div>
          </section>

          <section className="metric-grid">
            <MetricCard primary label="Records in view" value={format(filteredRows.length)} note={filteredRows.length === rows.length ? "All available records" : "Filtered from " + format(rows.length) + " total"} icon={<Database size={16} />} />
            <MetricCard label={measure || "Numeric measures"} value={measure ? format(total) : format(columns.length)} note={measure ? "Total across filtered records" : "No numeric measure detected"} icon={<Activity size={16} />} />
            <MetricCard label={measure ? "Average " + measure : "Data completeness"} value={measure ? format(average) : format(completeness) + "%"} note={measure ? format(measureValues.length) + " numeric records" : format(missingCells) + " blank cells across this selection"} icon={<TrendingUp size={16} />} />
            <MetricCard label={dimension ? "Distinct " + dimension : "Worksheets"} value={dimension ? format(distinctCount) : format(sheets.length)} note={dimension ? "Unique values in current selection" : "Usable worksheets in this workbook"} icon={<Users size={16} />} />
          </section>

          <section className="chart-grid">
            <Panel title={dateColumn ? "Trend over time" : dimension ? "Performance by " + dimension : "Measure distribution"} subtitle={dateColumn ? "Monthly " + (measure || "record") + " trend · " + dateColumn : dimension ? "Top groups ranked by " + (measure || "record count") : "Distribution of the selected numeric measure"}>
              {trendData.length > 0 ? (
                <div className="chart-wrap"><ResponsiveContainer width="100%" height={300}><ComposedChart data={trendData} margin={{ top: 14, right: 12, left: 0, bottom: 8 }}><CartesianGrid stroke="#e9eef3" vertical={false} /><XAxis dataKey="period" tickFormatter={shortPeriod} tick={tickStyle} axisLine={false} tickLine={false} minTickGap={18} /><YAxis tick={tickStyle} axisLine={false} tickLine={false} /><Tooltip contentStyle={tooltipStyle} labelFormatter={shortPeriod} formatter={(value: number) => [format(value), measure || "Records"]} /><Bar dataKey="value" name={measure || "Records"} fill="#0b8f83" radius={[5, 5, 0, 0]} maxBarSize={34} /><Line type="monotone" dataKey="value" stroke="#e39a50" strokeWidth={2} dot={{ r: 3, fill: "#e39a50" }} activeDot={{ r: 5 }} /></ComposedChart></ResponsiveContainer></div>
              ) : categoryData.length > 0 ? (
                <div className="chart-wrap"><ResponsiveContainer width="100%" height={320}><BarChart data={categoryData} layout="vertical" margin={{ top: 5, right: 24, left: 12, bottom: 5 }}><CartesianGrid stroke="#e9eef3" horizontal={false} /><XAxis type="number" tick={tickStyle} axisLine={false} tickLine={false} /><YAxis type="category" dataKey="name" width={112} tick={tickStyle} axisLine={false} tickLine={false} /><Tooltip contentStyle={tooltipStyle} formatter={(value: number) => [format(value), measure || "Records"]} /><Bar dataKey="value" name={measure || "Records"} fill="#0b8f83" radius={[0, 5, 5, 0]} maxBarSize={22}>{categoryData.map((item, index) => <Cell key={item.name} fill={COLORS[index % COLORS.length]} />)}</Bar></BarChart></ResponsiveContainer></div>
              ) : <div className="empty-state">There is not enough date or category data to build a chart from this sheet.</div>}
            </Panel>

            <Panel title="Category breakdown" subtitle={dimension ? "Share of records by " + dimension : "Select a grouping field to see the breakdown"}>
              {distribution.length > 0 ? (
                <div className="donut-layout"><div className="donut-chart"><ResponsiveContainer width="100%" height={220}><PieChart><Pie data={distribution} dataKey="value" nameKey="name" innerRadius={61} outerRadius={88} paddingAngle={2} stroke="none">{distribution.map((item, index) => <Cell key={item.name} fill={COLORS[index % COLORS.length]} />)}</Pie><Tooltip contentStyle={tooltipStyle} formatter={(value: number) => [format(value), "Records"]} /></PieChart></ResponsiveContainer></div><div className="legend-list">{distribution.slice(0, 7).map((item, index) => <div key={item.name}><span><i style={{ background: COLORS[index % COLORS.length] }} />{item.name}</span><b>{format(item.value)}</b></div>)}</div></div>
              ) : <div className="empty-state">Choose a category field in “Compare by” to generate a distribution.</div>}
            </Panel>
          </section>

          {planColumn && actualColumn && (
            <>
              <section className="metric-grid metric-grid-compact">
                <MetricCard label="Planned · " value={format(filteredRows.reduce((sum, row) => sum + (numeric(row[planColumn]) || 0), 0))} note={planColumn} icon={<CalendarDays size={16} />} />
                <MetricCard label="Completed · " value={format(filteredRows.reduce((sum, row) => sum + (numeric(row[actualColumn]) || 0), 0))} note={actualColumn} icon={<CheckCircle2 size={16} />} />
                <MetricCard label="Attainment" value={format(filteredRows.reduce((sum, row) => sum + (numeric(row[planColumn]) || 0), 0) ? filteredRows.reduce((sum, row) => sum + (numeric(row[actualColumn]) || 0), 0) / filteredRows.reduce((sum, row) => sum + (numeric(row[planColumn]) || 0), 0) * 100 : 0) + "%"} note="Completed divided by planned" icon={<TrendingUp size={16} />} />
              </section>
              <section className="chart-grid">
                <Panel title="Planned vs completed" subtitle="Side-by-side comparison by " + (dimension || "record set")}>
                  {comparisonData.length > 0 ? <div className="chart-wrap"><ResponsiveContainer width="100%" height={285}><BarChart data={comparisonData} margin={{ top: 12, right: 10, left: 0, bottom: 4 }}><CartesianGrid stroke="#e9eef3" vertical={false} /><XAxis dataKey="name" tick={tickStyle} axisLine={false} tickLine={false} /><YAxis tick={tickStyle} axisLine={false} tickLine={false} /><Tooltip contentStyle={tooltipStyle} /><Bar dataKey="planned" name="Planned" fill="#afc6ec" radius={[4, 4, 0, 0]} /><Bar dataKey="actual" name="Completed" fill="#0b8f83" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div> : <div className="empty-state">No grouping field is available for this comparison.</div>}
                </Panel>
                <Panel title="Monthly scorecard" subtitle="Planned, completed and attainment by month">
                  {scorecard.length > 0 ? <div className="table-wrap"><table><thead><tr><th>Month</th><th>Records</th><th>Planned</th><th>Completed</th><th>Attainment</th></tr></thead><tbody>{scorecard.map(item => <tr key={item.month}><td>{shortPeriod(item.month)}</td><td>{format(item.records)}</td><td>{format(item.planned)}</td><td>{format(item.actual)}</td><td><span className={"attainment-pill" + (item.attainment >= 100 ? " good" : "")}>{format(item.attainment)}%</span></td></tr>)}</tbody></table></div> : <div className="empty-state">A usable date field is needed for a monthly scorecard.</div>}
                </Panel>
              </section>
            </>
          )}

          {criticalColumn && (
            <section className="chart-grid">
              <Panel title="Critical records" subtitle={criticalIsNumeric ? "Sum of " + criticalColumn : "Rows explicitly marked critical in " + criticalColumn}>
                <div className="critical-summary"><strong>{format(criticalTotal)}</strong><span>critical count in the current selection</span></div>
                {criticalDaily.length > 0 ? <div className="chart-wrap"><ResponsiveContainer width="100%" height={230}><BarChart data={criticalDaily} margin={{top:8,right:8,left:0,bottom:4}}><CartesianGrid stroke="#e9eef3" vertical={false}/><XAxis dataKey="day" tick={tickStyle} axisLine={false} tickLine={false} minTickGap={18}/><YAxis tick={tickStyle} axisLine={false} tickLine={false}/><Tooltip contentStyle={tooltipStyle}/><Bar dataKey="on" name="On location" stackId="cp" fill="#0b8f83"/><Bar dataKey="off" name="Off location" stackId="cp" fill="#e39a50" radius={[4,4,0,0]}/></BarChart></ResponsiveContainer></div> : <div className="empty-state">No date and on/off-location combination was detected for a daily chart.</div>}
              </Panel>
              <Panel title="Critical location breakdown" subtitle={locationColumn ? "Critical records grouped by " + locationColumn : "Location split appears when a location field is present"}>
                {locationBreakdown.length > 0 ? <div className="legend-list location-list">{locationBreakdown.map((item,index)=><div key={item.name}><span><i style={{background:COLORS[index%COLORS.length]}}/>{item.name}</span><b>{format(item.value)}</b></div>)}</div> : <div className="empty-state">No location status field was detected.</div>}
              </Panel>
            </section>
          )}

          {cpColumn && (
            <Panel title="Last contact point records" subtitle={"Latest contact-point entries from " + cpColumn}>
              <div className="table-wrap"><table><thead><tr>{[dateColumn,employeeColumn,dimension,zoneColumn,cpColumn,locationColumn].filter((column,index,array): column is string => Boolean(column) && array.indexOf(column) === index).map(column => <th key={column}>{column}</th>)}</tr></thead><tbody>{latestContactRows.map((row,index)=><tr key={index}>{[dateColumn,employeeColumn,dimension,zoneColumn,cpColumn,locationColumn].filter((column,index,array): column is string => Boolean(column) && array.indexOf(column) === index).map(column=><td key={column}>{clean(row[column]) || "—"}</td>)}</tr>)}</tbody></table></div>
            </Panel>
          )}

          <Panel title="Data explorer" subtitle="Search, filter and inspect the rows used to generate this report" action={<span className="result-count">{format(filteredRows.length)} records</span>}>
            <div className="table-wrap"><table><thead><tr>{columns.slice(0, 10).map(column => <th key={column}>{column}</th>)}</tr></thead><tbody>{visibleRows.map((row, index) => <tr key={page * pageSize + index}>{columns.slice(0, 10).map(column => <td key={column}>{clean(row[column]) || "—"}</td>)}</tr>)}</tbody></table></div>
            <div className="table-footer"><span>Page {page + 1} of {pageCount} · {format(filteredRows.length)} matching records</span><div><button className="button button-outline" disabled={page === 0} onClick={() => setPage(value => Math.max(0, value - 1))}>Previous</button><button className="button button-outline" disabled={page + 1 >= pageCount} onClick={() => setPage(value => Math.min(pageCount - 1, value + 1))}>Next</button></div></div>
          </Panel>
          <div className="footer-note"><span>Detected measures: {numericColumns.join(" · ") || "None"}</span><span>Detected dimensions: {dimensions.join(" · ") || "None"}</span><span>Completeness: {format(completeness)}%</span></div>
        </div>
      )}

      {pendingMerge && (
        <div className="modal-backdrop"><section className="merge-modal"><button className="modal-close" onClick={() => { setPendingMerge(null); setPendingSheets([]); setPendingFileName(""); }}><X size={17} /></button><span className="eyebrow">SECOND WORKBOOK DETECTED</span><h2>What should happen to the current dashboard?</h2><p>Found {format(pendingMerge.rows.length)} records in “{pendingMerge.name}”. You can append them to the current worksheet or start a fresh report.</p><div className="modal-actions"><button className="button button-outline" onClick={replaceWithPending}>Replace current data</button><button className="button button-primary" onClick={appendPending}>Append rows</button></div></section></div>
      )}

      {busy && <div className="progress-toast"><div><span>Reading your workbook locally…</span><b>{progress}%</b></div><div className="progress-track"><i style={{ width: progress + "%" }} /></div></div>}
      {message && <div className="message-toast"><span>{message}</span><button onClick={() => setMessage("")}><X size={15} /></button></div>}
    </main>
  );
}