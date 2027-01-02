"use client";

import { useMemo, useState } from "react";
import { Activity, CalendarDays, CheckCircle2, Download, Filter, MapPin, Search, Users } from "lucide-react";
import {
  Bar, BarChart, CartesianGrid, Cell, ComposedChart, Line, LineChart, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis, Legend
} from "recharts";

type RowData = Record<string, string | number | boolean | null>;
type Sheet = { name: string; columns: string[]; rows: RowData[] };
type Props = { fileName: string; sheets: Sheet[]; activeSheetName: string };

const C = { navy: "#10263e", ink: "#152c46", muted: "#62758a", teal: "#0ca995", tealDark: "#09796e", ice: "#afc6ec", orange: "#e79945", blue: "#527fd7", line: "#e1e8f0" };
const PALETTE = [C.teal, C.blue, C.orange, "#7c8fbd", "#80a99d", "#bd8b9c", "#9aabbd"];
const clean = (v: unknown) => v === null || v === undefined ? "" : String(v).trim();
const norm = (v: string) => v.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const number = (v: unknown) => {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  const s = clean(v).replace(/[,$%()\s]/g, "");
  if (!s || !/^-?\d+(\.\d+)?$/.test(s)) return 0;
  return Number(s);
};
const fmt = (v: number) => new Intl.NumberFormat("en", { maximumFractionDigits: 1 }).format(v);
const percent = (a: number, b: number) => b ? a / b * 100 : 0;
const monthName = (v: unknown) => {
  const s = clean(v).toUpperCase();
  if (/^\d{4}-\d{1,2}-\d{1,2}/.test(s)) {
    const d = new Date(s);
    if (!Number.isNaN(d.getTime())) return d.toLocaleString("en", { month: "short" }).toUpperCase();
  }
  const m = s.match(/^([A-Z]{3,9})/);
  if (m) return m[1].slice(0, 3);
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? s.slice(0, 3) : d.toLocaleString("en", { month: "short" }).toUpperCase();
};
const shortDate = (v: unknown) => {
  const d = new Date(clean(v));
  return Number.isNaN(d.getTime()) ? clean(v) : d.toLocaleDateString("en", { day: "2-digit", month: "short" });
};
function resolve(columns: string[], patterns: RegExp[]) {
  return columns.find(c => patterns.some(p => p.test(norm(c)))) || "";
}
function aggregate(rows: RowData[], f: Record<string, string>) {
  const sum = (key: string) => key ? rows.reduce((a, r) => a + number(r[key]), 0) : 0;
  return {
    records: rows.length, employees: new Set(rows.map(r => clean(r[f.employee])).filter(Boolean)).size,
    cp: sum(f.cp), ot: sum(f.ot), ol: sum(f.ol), plan: sum(f.plan), done: sum(f.done), pdc: sum(f.pdc), olcall: sum(f.olcall)
  };
}
function Panel({ eyebrow, title, subtitle, children, action }: { eyebrow?: string; title: string; subtitle?: string; children: React.ReactNode; action?: React.ReactNode }) {
  return <article className="mr-panel"><div className="mr-panel-head"><div>{eyebrow && <span className="mr-mini-label">{eyebrow}</span>}<h3>{title}</h3>{subtitle && <p>{subtitle}</p>}</div>{action}</div>{children}</article>;
}
function Donut({data,totalLabel}:{data:{name:string;value:number;color:string}[];totalLabel:string}) {
  const total=data.reduce((a,x)=>a+x.value,0), first=data[0]?.value||0, share=percent(first,total);
  return <div className="mr-donut-layout"><div className="mr-donut"><div className="mr-ring" style={{background:`conic-gradient(${data[0]?.color||C.teal} ${share}%, ${data[1]?.color||C.orange} 0)`}}><div className="mr-ring-inner"><b>{share.toFixed(1)}%</b><small>{data[0]?.name||totalLabel}</small></div></div></div><div className="mr-legend">{data.map(x=><div key={x.name}><span><i style={{background:x.color}}/>{x.name}</span><b>{fmt(x.value)}<small>{percent(x.value,total).toFixed(1)}%</small></b></div>)}</div></div>;
}
function ReferenceCriticalDaily({data}:{data:any[]}){const days=Array.from({length:31},(_,i)=>({d:i+1,on:0,off:0}));data.forEach(x=>{const m=String(x.day).match(/(\\d{1,2})$/),d=m?Number(m[1]):NaN;if(d>=1&&d<=31){days[d-1].on+=x.on;days[d-1].off+=x.off}});const max=Math.max(1,...days.map(x=>x.on+x.off)),step=Math.max(1,Math.ceil(max/5)),top=step*5,W=660,H=248,L=45,R=12,T=15,B=31,pw=W-L-R,ph=H-T-B,gw=pw/31,bw=Math.min(15,gw*.72);return <svg className="mr-reference-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Daily critical contact points by location status">{Array.from({length:6},(_,i)=>{const v=i*step,y=T+ph-ph*v/top;return <g key={i}><line x1={L} y1={y} x2={W-R} y2={y} stroke="#e1e8f0"/><text x={L-9} y={y+4} textAnchor="end" fontSize="12" fill="#62758a">{fmt(v)}</text></g>})}{days.map(x=>{const cx=L+gw*(x.d-.5),base=T+ph,ho=ph*x.off/top,hn=ph*x.on/top;return <g key={x.d}>{x.off>0&&<rect x={cx-bw/2} y={base-ho} width={bw} height={Math.max(.7,ho)} rx="2" fill="#ffc477"><title>Dec {x.d} · Off Location: {x.off}</title></rect>}{x.on>0&&<rect x={cx-bw/2} y={base-ho-hn} width={bw} height={Math.max(.7,hn)} rx="2" fill="#0ca995"><title>Dec {x.d} · On Location: {x.on}</title></rect>}{[1,5,10,15,20,25,30].includes(x.d)&&<text x={cx} y={H-7} textAnchor="middle" fontSize="11.5" fill="#62758a">{x.d}</text>}</g>})}</svg>}
function Sparkline({values,color}:{values:number[];color:string}){const v=values.length?values:[0,0],lo=Math.min(...v,0),hi=Math.max(...v,1),span=Math.max(1,hi-lo),pts=v.map((n,i)=>`${v.length===1?50:4+i*92/(v.length-1)},${27-(n-lo)/span*22}`).join(" ");return <svg className="mr-spark" viewBox="0 0 100 32" aria-hidden="true"><polyline points={pts} fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/></svg>}
function ReferenceVolume({data}:{data:any[]}){const W=660,H=246,L=60,R=12,T=15,B=32,pw=W-L-R,ph=H-T-B,max=Math.max(1,...data.flatMap(x=>[x.plan,x.done])),step=Math.max(1,Math.ceil(max/4)),top=step*4,gw=pw/Math.max(1,data.length),bw=Math.min(35,gw*.3);return <svg className="mr-reference-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Planned and completed calls by month">{[0,1,2,3,4].map(i=>{const y=T+ph-ph*i/4;return <g key={i}><line x1={L} y1={y} x2={W-R} y2={y} stroke="#e1e8f0"/><text x={L-10} y={y+4} textAnchor="end" fontSize="12" fill="#62758a">{fmt(step*i)}</text></g>})}{data.map((x,i)=>{const cx=L+gw*(i+.5),hp=ph*x.plan/top,hd=ph*x.done/top;return <g key={x.period}><rect x={cx-bw-2} y={T+ph-hp} width={bw} height={Math.max(1,hp)} rx="4" fill="#afc6ec"/><rect x={cx+2} y={T+ph-hd} width={bw} height={Math.max(1,hd)} rx="4" fill="#0ca995"/><text x={cx} y={H-7} textAnchor="middle" fontSize="12" fill="#62758a">{x.period}</text></g>})}</svg>}
function ReferenceLines({data,series}:{data:any[];series:{key:string;name:string;color:string}[]}){const W=640,H=242,L=57,R=14,T=22,B=31,pw=W-L-R,ph=H-T-B,vals=series.flatMap(x=>data.map(d=>Number(d[x.key]||0))),lo=Math.max(0,Math.floor(Math.min(...vals,0)/10)*10),hi=Math.max(lo+20,Math.ceil(Math.max(...vals,20)/10)*10),x=i=>data.length===1?L+pw/2:L+pw*i/(data.length-1),y=v=>T+ph-ph*(v-lo)/(hi-lo);return <svg className="mr-reference-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={series.map(x=>x.name).join(" and ")+" by month"}>{Array.from({length:(hi-lo)/10+1},(_,i)=>{const v=lo+i*10,yy=y(v);return <g key={i}><line x1={L} y1={yy} x2={W-R} y2={yy} stroke="#e1e8f0"/><text x={L-10} y={yy+4} textAnchor="end" fontSize="12" fill="#62758a">{v}%</text></g>})}{series.map(z=><g key={z.key}><polyline points={data.map((d,i)=>`${x(i)},${y(Number(d[z.key]||0))}`).join(" ")} fill="none" stroke={z.color} strokeWidth="2.7" strokeLinejoin="round" strokeLinecap="round"/>{data.map((d,i)=>{const v=Number(d[z.key]||0),xx=x(i),yy=y(v);return <g key={i}><circle cx={xx} cy={yy} r="4.7" fill={z.color} stroke="#fff" strokeWidth="1.5"/><text x={xx} y={yy-10} textAnchor="middle" fontSize="11.5" fontWeight="bold" fill={z.color}>{v.toFixed(1)}%</text></g>})}</g>)}{data.map((d,i)=><text key={i} x={x(i)} y={H-7} textAnchor="middle" fontSize="12" fill="#62758a">{d.period}</text>)}</svg>}

export default function MrepReport({ fileName, sheets, activeSheetName }: Props) {
  const baseSheet = sheets.find(s => s.name === activeSheetName) || sheets[0];
  const criticalSheet = sheets.find(s => /critical/i.test(s.name)) || null;
  const sourceSheet = baseSheet?.columns.some(c => /planned|completed/i.test(c)) ? baseSheet : sheets.find(s => !/critical/i.test(s.name) && s.columns.some(c => /planned|completed/i.test(c))) || baseSheet;
  const rows = sourceSheet?.rows || [];
  const columns = sourceSheet?.columns || [];
  const f = useMemo(() => ({
    employee: resolve(columns, [/^emp id$/, /employee id/, /staff id/]),
    employeeName: resolve(columns, [/employee name/, /^employee$/, /staff name/, /representative/]),
    team: resolve(columns, [/^team$/, /team name/, /sales team/]),
    designation: resolve(columns, [/designation/, /job title/]),
    town: resolve(columns, [/base town/, /base city/, /town/]),
    zone: resolve(columns, [/^zone$/, /operating zone/, /region/]),
    month: resolve(columns, [/^month$/, /month name/, /report month/, /period/]),
    cp: resolve(columns, [/^total cp$/, /^cp$/, /total contact points/, /^cp count$/, /contact points$/]),
    ot: resolve(columns, [/on time cp/, /on time contact/, /^on time$/]),
    ol: resolve(columns, [/on location cp/, /on site cp/, /on location contact/, /^on location$/]),
    plan: resolve(columns, [/planned calls/, /^call plan$/, /planned call volume/, /^planned$/, /plan calls/, /calls planned/, /calls? plan$/]),
    done: resolve(columns, [/completed calls/, /^calls completed$/, /total completed calls/, /^completed$/, /calls done/]),
    pdc: resolve(columns, [/planned.*completed/, /completed.*planned/, /planned done calls/, /plan done/, /planned.*done/]),
    olcall: resolve(columns, [/on location call/, /on site calls/]),
    flag: resolve(columns, [/flagged|consistency flag|data quality flag/]),
    lastCp: resolve(columns, [/last contact point/, /last cp/, /latest contact point/])
  }), [columns]);
  const criticalColumns = criticalSheet?.columns || [];
  const cf = useMemo(() => ({
    date: resolve(criticalColumns, [/^date$/, /contact date/, /visit date/]),
    team: resolve(criticalColumns, [/^team$/, /team name/]),
    zone: resolve(criticalColumns, [/^zone$/, /region/]),
    employee: resolve(criticalColumns, [/employee name/, /^employee$/, /staff name/]),
    status: resolve(criticalColumns, [/cp status/, /critical status/, /^status$/]),
    location: resolve(criticalColumns, [/location status/, /local out/, /^location$/, /on off/]),
    cp: resolve(criticalColumns, [/contact point/, /^cp name$/])
  }), [criticalColumns]);

  const [month, setMonth] = useState("ALL");
  const [team, setTeam] = useState("ALL");
  const [zone, setZone] = useState("ALL");
  const [search, setSearch] = useState("");
  const [explorerMode, setExplorerMode] = useState<"teams"|"zones"|"employees">("teams");
  const [page, setPage] = useState(0);\n  const [critSearch, setCritSearch] = useState("");\n  const [critLocationFilter, setCritLocationFilter] = useState("ALL");\n  const [critMeetingFilter, setCritMeetingFilter] = useState("ALL");\n  const [critPage, setCritPage] = useState(0);
  const monthOptions = useMemo(() => [...new Set(rows.map(r => monthName(r[f.month])).filter(Boolean))], [rows, f.month]);
  const teams = useMemo(() => [...new Set(rows.map(r => clean(r[f.team])).filter(Boolean))].sort(), [rows, f.team]);
  const zones = useMemo(() => [...new Set(rows.map(r => clean(r[f.zone])).filter(Boolean))].sort(), [rows, f.zone]);
  const filtered = useMemo(() => rows.filter(r =>
    (month === "ALL" || monthName(r[f.month]) === month) &&
    (team === "ALL" || clean(r[f.team]) === team) &&
    (zone === "ALL" || clean(r[f.zone]) === zone) &&
    (!search || columns.some(c => clean(r[c]).toLowerCase().includes(search.toLowerCase())))
  ), [rows, month, team, zone, search, f, columns]);
  const all = aggregate(filtered, f);
  const monthly = useMemo(() => {
    const map = new Map<string, RowData[]>();
    filtered.forEach(r => { const k = monthName(r[f.month]) || "—"; map.set(k, [...(map.get(k)||[]), r]); });
    const order = ["JUL","AUG","SEP","OCT","NOV","DEC","JAN","FEB","MAR","APR","MAY","JUN"];
    return [...map].map(([period, rs]) => { const a=aggregate(rs,f); return {period, ...a, attainment:percent(a.done,a.plan), fulfillment:percent(a.pdc,a.plan), onTime:percent(a.ot,a.cp), onLocation:percent(a.ol,a.cp)}; }).sort((a,b)=>order.indexOf(a.period)-order.indexOf(b.period));
  }, [filtered,f]);
  const byTeam = useMemo(() => {
    const map = new Map<string, RowData[]>();
    filtered.forEach(r => { const k=clean(r[f.team])||"Unassigned"; map.set(k,[...(map.get(k)||[]),r]); });
    return [...map].map(([name,rs])=>{const a=aggregate(rs,f);return {name,...a,attainment:percent(a.done,a.plan),fulfillment:percent(a.pdc,a.plan),onTime:percent(a.ot,a.cp),onLocation:percent(a.ol,a.cp)}}).sort((a,b)=>b.done-a.done);
  },[filtered,f]);
  const byZone = useMemo(() => {
    const map = new Map<string, RowData[]>();
    filtered.forEach(r => { const k=clean(r[f.zone])||"Unassigned"; map.set(k,[...(map.get(k)||[]),r]); });
    return [...map].map(([name,rs])=>{const a=aggregate(rs,f);return {name,...a,attainment:percent(a.done,a.plan),fulfillment:percent(a.pdc,a.plan),onTime:percent(a.ot,a.cp),onLocation:percent(a.ol,a.cp)}}).sort((a,b)=>b.done-a.done);
  },[filtered,f]);
  const topTeam = byTeam[0];
  const peakMonth = [...monthly].sort((a,b)=>b.done-a.done)[0];
  const criticalRows = (criticalSheet?.rows || []).filter(r =>
    (!cf.status || /critical/i.test(clean(r[cf.status]))) &&
    (!team || team==="ALL" || !cf.team || clean(r[cf.team])===team) &&
    (!zone || zone==="ALL" || !cf.zone || clean(r[cf.zone])===zone) &&
    (!month || month==="ALL" || !cf.date || monthName(r[cf.date])===month)
  );
  const criticalFilteredRows = useMemo(() => criticalRows.filter(r =>
    (critLocationFilter==="ALL" || !cf.location || clean(r[cf.location])===critLocationFilter) &&
    (critMeetingFilter==="ALL" || !cf.meeting || clean(r[cf.meeting])===critMeetingFilter) &&
    (!critSearch || criticalColumns.some(c=>clean(r[c]).toLowerCase().includes(critSearch.toLowerCase())))
  ), [criticalRows,critLocationFilter,critMeetingFilter,critSearch,cf.location,cf.meeting,criticalColumns]);
  const criticalMeetings = [...new Set((criticalSheet?.rows||[]).map(r=>clean(r[cf.meeting])).filter(Boolean))].sort();
  const criticalLocations = [...new Set((criticalSheet?.rows||[]).map(r=>clean(r[cf.location])).filter(Boolean))].sort();
  const criticalBaseCP = rows.filter(r=>monthName(r[f.month])==="DEC" && (team==="ALL"||clean(r[f.team])===team) && (zone==="ALL"||clean(r[f.zone])===zone)).reduce((a,r)=>a+number(r[f.cp]),0);
  const criticalLocal = cf.localOut ? criticalRows.filter(r=>/^local$/i.test(clean(r[cf.localOut]))).length : 0;
  const criticalOutstation = cf.localOut ? criticalRows.filter(r=>/outstation|out station|out/i.test(clean(r[cf.localOut]))).length : 0;
  const criticalLocation = cf.location ? [
    {name:"On location",value:criticalRows.filter(r=>/^(on|local|yes|true|1)$/i.test(clean(r[cf.location]))).length,color:C.teal},
    {name:"Off location",value:criticalRows.filter(r=>/^(off|outstation|no|false|0)$/i.test(clean(r[cf.location]))).length,color:C.orange}
  ].filter(x=>x.value>0) : [];
  const criticalDaily = useMemo(() => {
    if (!cf.date || !cf.location) return [];
    const map=new Map<string,{day:string;on:number;off:number}>();
    criticalRows.forEach(r=>{const day=clean(r[cf.date]);if(!day)return;const x=map.get(day)||{day,on:0,off:0};if(/^(on|local|yes|true|1)$/i.test(clean(r[cf.location])))x.on++;else x.off++;map.set(day,x)});
    return [...map.values()].sort((a,b)=>a.day.localeCompare(b.day));
  },[criticalRows,cf.date,cf.location]);
  const completeness = filtered.length && columns.length ? 100*(1-filtered.reduce((a,r)=>a+columns.filter(c=>!clean(r[c])).length,0)/(filtered.length*columns.length)) : 0;
  const flagged = f.flag ? filtered.filter(r=>!!clean(r[f.flag]) && !/^(0|false|no|ok)$/i.test(clean(r[f.flag]))).length : 0;
  const lastCpRows = f.lastCp ? [...filtered].filter(r=>clean(r[f.lastCp])).slice(0,12) : [];
  const explorerRows: any[] = explorerMode==="teams" ? byTeam : explorerMode==="zones" ? byZone : (() => { const map = new Map<string, RowData[]>(); filtered.forEach(r => { const name = clean(r[f.employeeName]) || clean(r[f.employee]) || "Unknown"; map.set(name, [...(map.get(name) || []), r]); }); return [...map].map(([name, rs]) => { const a = aggregate(rs, f); return { name, team: clean(rs[0][f.team]), zone: clean(rs[0][f.zone]), ...a, attainment: percent(a.done,a.plan), fulfillment: percent(a.pdc,a.plan), onTime: percent(a.ot,a.cp), onLocation: percent(a.ol,a.cp) }; }).sort((a,b)=>b.done-a.done); })();
  const criticalTeam = useMemo(() => {
    if (!cf.team) return [];
    const map=new Map<string,{name:string;value:number;on:number;off:number;local:number;out:number}>();
    criticalRows.forEach(r=>{const name=clean(r[cf.team])||"Unassigned";const x=map.get(name)||{name,value:0,on:0,off:0,local:0,out:0};x.value++;if(/^(on|local|yes|true|1)$/i.test(clean(r[cf.location])))x.on++;else x.off++;if(cf.localOut&&/^local$/i.test(clean(r[cf.localOut])))x.local++;else if(cf.localOut&&/outstation|out station|out/i.test(clean(r[cf.localOut])))x.out++;map.set(name,x)});
    return [...map.values()].sort((a,b)=>b.value-a.value).slice(0,12);
  },[criticalRows,cf.team,cf.location,cf.localOut]);
  const noMrep = !f.team || !f.zone || !f.month || !f.plan || !f.done;
  const tooltip = {border:"1px solid #e1e8f0",borderRadius:10,boxShadow:"0 8px 24px #10263e18",fontSize:12};
  const downloadCriticalCSV = () => {
    const csv=[criticalColumns,...criticalFilteredRows.map(r=>criticalColumns.map(c=>clean(r[c])))].map(line=>line.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(",")).join("\\r\\n");
    const url=URL.createObjectURL(new Blob(["\\ufeff"+csv],{type:"text/csv;charset=utf-8"}));
    const a=document.createElement("a");a.href=url;a.download="mrep-critical-cp-filtered.csv";a.click();URL.revokeObjectURL(url);
  };
  const downloadCSV = () => {
    const csv=[columns,...filtered.map(r=>columns.map(c=>clean(r[c])))].map(line=>line.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(",")).join("\r\n");
    const url=URL.createObjectURL(new Blob(["\ufeff"+csv],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="mrep-filtered-data.csv";a.click();URL.revokeObjectURL(url);
  };
  if (noMrep) return null;

  return <main className="mr-report">
    <div className="mr-intro"><div><span className="mr-eyebrow">FIELD OPERATIONS / PERFORMANCE</span><h1>Field performance</h1><p>{fileName.replace(/\.[^.]+$/,"")} · {fmt(filtered.length)} employee-month records</p></div><button className="mr-export" onClick={downloadCSV}><Download size={15}/> Export CSV</button></div>
    <section className="mr-filters"><label>Month<select value={month} onChange={e=>{setMonth(e.target.value);setPage(0)}}><option value="ALL">All months</option>{monthOptions.map(x=><option key={x}>{x}</option>)}</select></label><label>Team<select value={team} onChange={e=>{setTeam(e.target.value);setPage(0)}}><option value="ALL">All teams</option>{teams.map(x=><option key={x}>{x}</option>)}</select></label><label>Zone<select value={zone} onChange={e=>{setZone(e.target.value);setPage(0)}}><option value="ALL">All zones</option>{zones.map(x=><option key={x}>{x}</option>)}</select></label><button onClick={()=>{setMonth("ALL");setTeam("ALL");setZone("ALL");setSearch("");}}>Reset</button></section>

    <section className="mr-kpis">
      <article className="mr-kpi-primary"><span>Completed calls</span><Sparkline values={monthly.map(x=>x.done)} color="#72ecda"/><b>{fmt(all.done)}</b><small>{fmt(all.plan)} planned calls</small></article>
      <article><span>Call attainment</span><Sparkline values={monthly.map(x=>x.attainment)} color="#527fd7"/><b>{percent(all.done,all.plan).toFixed(1)}%</b><small>Completed vs. planned</small></article>
      <article><span>On-Time CP</span><Sparkline values={monthly.map(x=>x.onTime)} color="#0ca995"/><b>{percent(all.ot,all.cp).toFixed(1)}%</b><small>{fmt(all.ot)} of {fmt(all.cp)}</small></article>
      <article><span>On Location CP</span><Sparkline values={monthly.map(x=>x.onLocation)} color="#e79945"/><b>{percent(all.ol,all.cp).toFixed(1)}%</b><small>{fmt(all.ol)} of {fmt(all.cp)}</small></article>
    </section>

    <section className="mr-block"><div className="mr-block-head"><span className="mr-eyebrow">MONTHLY PERFORMANCE</span><h2>How volume and quality moved</h2><p>Highlights, contact-point trends and a month-by-month scorecard for the current filter.</p></div>
      <div className="mr-highlights">{[
        ["Peak completions",peakMonth?peakMonth.period+" · "+fmt(peakMonth.done):"—","Highest completed-call month",C.teal],
        ["Call attainment",percent(all.done,all.plan).toFixed(1)+"%","Completed calls against planned volume",C.blue],
        ["Plan fulfillment",percent(all.pdc,all.plan).toFixed(1)+"%","Planned calls actually completed",C.orange],
        ["Top team",topTeam?topTeam.name:"—",topTeam?fmt(topTeam.done)+" completed calls":"No team data",C.tealDark]
      ].map(x=><article className="mr-highlight" style={{"--mr-accent":x[3]} as React.CSSProperties} key={x[0]}><span>{x[0]}</span><b>{x[1]}</b><small>{x[2]}</small></article>)}</div>
      <div className="mr-chart-pair">
        <Panel title="Call volume" subtitle={peakMonth?"Peak completions: "+peakMonth.period+" · "+fmt(peakMonth.done):"Planned and completed calls by month"} legend={<div className="mr-chart-legend"><span><i style={{background:C.ice}}/>Planned</span><span><i style={{background:C.teal}}/>Completed</span></div>}><div className="mr-chart"><ReferenceVolume data={monthly}/></div></Panel>
        <Panel title="Call mix" subtitle="Planned completions and unplanned calls"><Donut data={[{name:"Planned completed",value:all.pdc,color:C.teal},{name:"Unplanned completed",value:Math.max(0,all.done-all.pdc),color:C.orange}]} totalLabel="completed"/></Panel>
      </div>
      <div className="mr-chart-pair">
        <Panel title="Call attainment & plan fulfillment" legend={<div className="mr-chart-legend"><span><i style={{background:C.teal}}/>Call attainment</span><span><i style={{background:C.blue}}/>Plan fulfillment</span></div>}><div className="mr-chart"><ReferenceLines data={monthly} series={[{key:"attainment",name:"Call attainment",color:C.teal},{key:"fulfillment",name:"Plan fulfillment",color:C.blue}]}/></div></Panel>
        <Panel title="Contact-point quality" subtitle="Rates across the selected months" legend={<div className="mr-chart-legend"><span><i style={{background:C.teal}}/>On-Time CP</span><span><i style={{background:C.orange}}/>On Location CP</span></div>}><div className="mr-chart"><ReferenceLines data={monthly} series={[{key:"onTime",name:"On-Time CP",color:C.teal},{key:"onLocation",name:"On Location CP",color:C.orange}]}/></div></Panel>
      </div>
      <Panel title="Monthly scorecard" subtitle="Counts and rates computed from summed records"><div className="mr-table-wrap"><table className="mr-table mr-month-table"><thead><tr><th>Month</th><th>Planned calls</th><th>Completed calls</th><th>Call attainment</th><th>Planned calls completed</th><th>Plan fulfillment</th><th>Unplanned calls completed</th><th>On-Time CP</th><th>On Location CP</th><th>On Location Call</th></tr></thead><tbody>{monthly.map(x=><tr key={x.period} onClick={()=>setMonth(x.period)}><td><button className="mr-link">{x.period}</button></td><td>{fmt(x.plan)}</td><td>{fmt(x.done)}</td><td>{percent(x.done,x.plan).toFixed(1)}%</td><td>{fmt(x.pdc)}</td><td>{percent(x.pdc,x.plan).toFixed(1)}%</td><td>{fmt(Math.max(0,x.done-x.pdc))}</td><td>{percent(x.ot,x.cp).toFixed(1)}%</td><td>{percent(x.ol,x.cp).toFixed(1)}%</td><td>{percent(x.olcall,x.done).toFixed(1)}%</td></tr>)}</tbody></table></div><div className="mr-note">Call attainment includes unplanned calls. Plan fulfillment counts only planned calls completed. Click a month in the table to filter the dashboard.</div></Panel>
    </section>

    <section className="mr-block"><div className="mr-block-head"><span className="mr-eyebrow">TEAM PERFORMANCE</span><h2>All teams, ranked by completed calls</h2><p>Compare volume, attainment and quality. Select a team name to filter every section.</p></div>
      <div className="mr-highlights mr-team-highlights">{[
        ["Largest completed volume",topTeam?topTeam.name+" · "+fmt(topTeam.done):"—","Highest completed-call volume",C.teal],
        ["Highest On-Time CP",[...byTeam].sort((a,b)=>b.onTime-a.onTime)[0]?.name+" · "+([...byTeam].sort((a,b)=>b.onTime-a.onTime)[0]?.onTime.toFixed(1)||"0")+"%","Best on-time contact-point rate",C.blue],
        ["Highest call attainment",[...byTeam].sort((a,b)=>b.attainment-a.attainment)[0]?.name+" · "+([...byTeam].sort((a,b)=>b.attainment-a.attainment)[0]?.attainment.toFixed(1)||"0")+"%","Completed calls against plan",C.orange]
      ].map(x=><article className="mr-highlight" style={{"--mr-accent":x[3]} as React.CSSProperties} key={x[0]}><span>{x[0]}</span><b>{x[1]}</b><small>{x[2]}</small></article>)}</div>
      <Panel title="Team league table" subtitle="Attainment = completed calls ÷ planned calls. Plan fulfillment = planned calls completed ÷ planned calls."><div className="mr-table-wrap"><table className="mr-table"><thead><tr><th>Rank</th><th>Team</th><th>Employees</th><th>Planned</th><th>Completed</th><th>Attainment</th><th>Plan fulfillment</th><th>On-Time CP</th><th>On Location CP</th><th>On Location Call</th></tr></thead><tbody>{byTeam.map((x,i)=><tr key={x.name} className={i===0?"mr-top-row":""}><td>{i+1}</td><td><button className="mr-link" onClick={()=>setTeam(x.name)}>{x.name}</button></td><td>{fmt(x.employees)}</td><td>{fmt(x.plan)}</td><td>{fmt(x.done)}</td><td><span className={"mr-pill "+(x.attainment>=100?"good":"")}>{x.attainment.toFixed(1)}%</span></td><td>{x.fulfillment.toFixed(1)}%</td><td>{x.onTime.toFixed(1)}%</td><td>{x.onLocation.toFixed(1)}%</td><td>{percent(x.olcall,x.done).toFixed(1)}%</td></tr>)}</tbody></table></div><div className="mr-note">Select a team to filter all sections. Reset the Team filter to restore all teams.</div></Panel>
    </section>

    <section className="mr-block"><div className="mr-block-head"><span className="mr-eyebrow">ZONES & DATA QUALITY</span><h2>Zone performance & record checks</h2><p>Operating-zone results alongside the source-data consistency summary for the current filter.</p></div>
      <div className="mr-highlights mr-team-highlights">{[
        ["Largest planned call volume",[...byZone].sort((a,b)=>b.plan-a.plan)[0]?.name+" · "+fmt([...byZone].sort((a,b)=>b.plan-a.plan)[0]?.plan||0),"Zone carrying the largest plan",C.teal],
        ["Highest On-Time CP",[...byZone].sort((a,b)=>b.onTime-a.onTime)[0]?.name+" · "+([...byZone].sort((a,b)=>b.onTime-a.onTime)[0]?.onTime.toFixed(1)||"0")+"%","Best on-time contact-point rate",C.blue],
        ["Highest On Location CP",[...byZone].sort((a,b)=>b.onLocation-a.onLocation)[0]?.name+" · "+([...byZone].sort((a,b)=>b.onLocation-a.onLocation)[0]?.onLocation.toFixed(1)||"0")+"%","Best on-location contact-point rate",C.orange]
      ].map(x=><article className="mr-highlight" style={{"--mr-accent":x[3]} as React.CSSProperties} key={x[0]}><span>{x[0]}</span><b>{x[1]}</b><small>{x[2]}</small></article>)}</div>
      <div className="mr-zone-grid"><Panel title="Zone performance" subtitle="Counts and quality rates by operating zone"><div className="mr-table-wrap"><table className="mr-table mr-zone-table"><thead><tr><th>Zone</th><th>Employees</th><th>Planned</th><th>Completed</th><th>Attainment</th><th>On-Time CP</th><th>On Location CP</th><th>On Location Call</th></tr></thead><tbody>{byZone.map(x=><tr key={x.name}><td><button className="mr-link" onClick={()=>setZone(x.name)}>{x.name}</button></td><td>{fmt(x.employees)}</td><td>{fmt(x.plan)}</td><td>{fmt(x.done)}</td><td>{x.attainment.toFixed(1)}%</td><td>{x.onTime.toFixed(1)}%</td><td>{x.onLocation.toFixed(1)}%</td><td>{percent(x.olcall,x.done).toFixed(1)}%</td></tr>)}</tbody></table></div></Panel>
        <Panel title="Record consistency" subtitle="Flagged employee-month records by month"><div className="mr-quality"><b>{f.flag?fmt(flagged):"—"}</b><span>flagged records · {f.flag?percent(flagged,filtered.length).toFixed(1)+"% of records":"no flag field supplied"}</span><div className="mr-quality-row"><span>Records in view</span><b>{fmt(filtered.length)}</b></div><h4 className="mr-flag-heading">Flagged records by month</h4>{monthly.map(x=>{const count=f.flag?filtered.filter(r=>monthName(r[f.month])===x.period&&!!clean(r[f.flag])&&!/^(0|false|no|ok)$/i.test(clean(r[f.flag]))).length:0;return <div className="mr-flag-row" key={x.period}><span>{x.period}</span><div><i style={{width:(flagged?Math.max(count?3:0,100*count/flagged):0)+"%"}}/></div><b>{fmt(count)}</b></div>})}<p>Only records explicitly flagged in the source workbook are counted.</p></div></Panel></div>
    </section>

    {criticalSheet && <section className="mr-block"><div className="mr-block-head"><span className="mr-eyebrow">CRITICAL CP · {month==="ALL"?"ALL MONTHS":month}</span><h2>Critical contact points: where attention is concentrated</h2><p>This section follows the Team and Zone filters. Use the month filter to focus the critical contact-point review.</p></div>
      <div className="mr-highlights mr-critical-highlights">{[
        ["Critical CP",fmt(criticalRows.length),new Set(criticalRows.map(r=>clean(r[cf.employee])).filter(Boolean)).size+" employees recorded",C.teal],
        ["On Location CP",percent(criticalLocation.find(x=>x.name==="On location")?.value||0,criticalRows.length).toFixed(1)+"%",fmt(criticalLocation.find(x=>x.name==="On location")?.value||0)+" of "+fmt(criticalRows.length),C.blue],
        ["Off Location CP",percent(criticalLocation.find(x=>x.name==="Off location")?.value||0,criticalRows.length).toFixed(1)+"%",fmt(criticalLocation.find(x=>x.name==="Off location")?.value||0)+" of "+fmt(criticalRows.length),C.orange],
        ["Share of selected CP",percent(criticalRows.length,criticalBaseCP).toFixed(1)+"%",fmt(criticalRows.length)+" of "+fmt(criticalBaseCP)+" contact points",C.tealDark]
      ].map(x=><article className="mr-highlight" style={{"--mr-accent":x[3]} as React.CSSProperties} key={x[0]}><span>{x[0]}</span><b>{x[1]}</b><small>{x[2]}</small></article>)}</div>
      <div className="mr-chart-pair"><Panel title="Critical CP by day" subtitle="Critical CP records by date" legend={<div className="mr-chart-legend"><span><i style={{background:C.teal}}/>On Location</span><span><i style={{background:"#ffc477"}}/>Off Location</span></div>}><div className="mr-chart"><ReferenceCriticalDaily data={criticalDaily}/></div></Panel>
        <Panel title="Location status" subtitle="Share of critical CP marked on location"><Donut data={criticalLocation} totalLabel="critical CP"/><div className="mr-location-rails">{criticalLocation.map(x=><div key={x.name}><div><span>{x.name}</span><b>{percent(x.value,criticalRows.length).toFixed(1)}% · {fmt(x.value)}</b></div><div className="mr-rail"><i style={{width:percent(x.value,criticalRows.length)+"%",background:x.color}}/></div></div>)}{cf.localOut&&<><div><div><span>Local</span><b>{percent(criticalLocal,criticalRows.length).toFixed(1)}% · {fmt(criticalLocal)}</b></div><div className="mr-rail"><i style={{width:percent(criticalLocal,criticalRows.length)+"%"}}/></div></div><div><div><span>Outstation</span><b>{percent(criticalOutstation,criticalRows.length).toFixed(1)}% · {fmt(criticalOutstation)}</b></div><div className="mr-rail"><i style={{width:percent(criticalOutstation,criticalRows.length)+"%",background:C.orange}}/></div></div></>}</div></Panel></div>
      <Panel title="Critical CP by team" subtitle="Volume and location mix by team"><div className="mr-table-wrap"><table className="mr-table"><thead><tr><th>Team</th><th>Critical CP</th><th>Share of selected CP</th><th>On Location</th><th>Off Location</th><th>On Location %</th><th>Local</th><th>Outstation</th></tr></thead><tbody>{criticalTeam.map(x=><tr key={x.name}><td><button className="mr-link" onClick={()=>setTeam(x.name)}>{x.name}</button></td><td>{fmt(x.value)}</td><td>{percent(x.value,criticalRows.length).toFixed(1)}%</td><td>{fmt(x.on)}</td><td>{fmt(x.off)}</td><td>{percent(x.on,x.value).toFixed(1)}%</td><td>{fmt(x.local)}</td><td>{fmt(x.out)}</td></tr>)}</tbody></table></div></Panel>
      <Panel title="Critical CP records" subtitle="Search, filter and review the source records"><div className="mr-crit-tools"><label><Search size={14}/><input value={critSearch} onChange={e=>{setCritSearch(e.target.value);setCritPage(0)}} placeholder="Search employee, team, CP…"/></label>{cf.location&&<select value={critLocationFilter} onChange={e=>{setCritLocationFilter(e.target.value);setCritPage(0)}}><option value="ALL">All location statuses</option>{criticalLocations.map(x=><option key={x}>{x}</option>)}</select>}{cf.meeting&&<select value={critMeetingFilter} onChange={e=>{setCritMeetingFilter(e.target.value);setCritPage(0)}}><option value="ALL">All meeting types</option>{criticalMeetings.map(x=><option key={x}>{x}</option>)}</select>}<button onClick={downloadCriticalCSV}>Export filtered CSV</button></div><div className="mr-table-wrap"><table className="mr-table"><thead><tr>{criticalColumns.slice(0,13).map(c=><th key={c}>{c}</th>)}</tr></thead><tbody>{criticalFilteredRows.slice(critPage*10,critPage*10+10).map((r,i)=><tr key={critPage*10+i}>{criticalColumns.slice(0,13).map(c=><td key={c}>{clean(r[c])||"—"}</td>)}</tr>)}</tbody></table></div><div className="mr-pager"><span>{fmt(criticalFilteredRows.length)} matching records · {criticalFilteredRows.length?critPage*10+1:0}–{Math.min(critPage*10+10,criticalFilteredRows.length)}</span><div><button disabled={critPage===0} onClick={()=>setCritPage(p=>Math.max(0,p-1))}>Previous</button><button disabled={(critPage+1)*10>=criticalFilteredRows.length} onClick={()=>setCritPage(p=>p+1)}>Next</button></div></div></Panel>
    </section>}

    <section className="mr-block"><div className="mr-block-head"><span className="mr-eyebrow">PERFORMANCE EXPLORER</span><h2>Search every team, zone or employee</h2><p>Sort the filtered results, page through employees and export the current table to CSV.</p></div>
      <Panel title="Performance detail" subtitle="Ranked operational performance"><div className="mr-explorer-head"><div className="mr-tabs"><button className={explorerMode==="teams"?"active":""} onClick={()=>{setExplorerMode("teams");setPage(0)}}>Teams</button><button className={explorerMode==="zones"?"active":""} onClick={()=>{setExplorerMode("zones");setPage(0)}}>Zones</button><button className={explorerMode==="employees"?"active":""} onClick={()=>{setExplorerMode("employees");setPage(0)}}>Employees</button></div><label className="mr-search"><Search size={14}/><input value={search} onChange={e=>{setSearch(e.target.value);setPage(0)}} placeholder="Search team, zone or employee"/></label></div>
        {explorerMode==="employees" && <div className="mr-chart"><ResponsiveContainer width="100%" height={Math.max(240,Math.min(10,explorerRows.length)*38)}><BarChart data={explorerRows.slice(0,10)} layout="vertical" margin={{top:8,right:16,left:8,bottom:4}}><CartesianGrid stroke="#eaf0f5" horizontal={false}/><XAxis type="number" tick={{fontSize:10,fill:C.muted}} axisLine={false} tickLine={false}/><YAxis type="category" dataKey="name" width={118} tick={{fontSize:10,fill:C.muted}} axisLine={false} tickLine={false}/><Tooltip contentStyle={tooltip}/><Legend/><Bar dataKey="plan" name="Planned" fill={C.ice} radius={[0,4,4,0]}/><Bar dataKey="done" name="Completed" fill={C.teal} radius={[0,4,4,0]}/></BarChart></ResponsiveContainer></div>}
        <div className="mr-table-wrap"><table className="mr-table"><thead><tr><th>Name</th><th>Team / Zone</th><th>Planned</th><th>Completed</th><th>Attainment</th><th>Plan fulfillment</th><th>On-Time CP</th><th>On Location CP</th></tr></thead><tbody>{explorerRows.slice(page*10,page*10+10).map((x:any,i:number)=><tr key={x.name+i}><td>{x.name}</td><td>{x.team||x.zone||"—"}</td><td>{fmt(x.plan)}</td><td>{fmt(x.done)}</td><td>{percent(x.done,x.plan).toFixed(1)}%</td><td>{percent(x.pdc||0,x.plan).toFixed(1)}%</td><td>{fmt(x.onTime||0)}%</td><td>{fmt(x.onLocation||0)}%</td></tr>)}</tbody></table></div>
        <div className="mr-pager"><span>{fmt(explorerRows.length)} results · Page {page+1} of {Math.max(1,Math.ceil(explorerRows.length/10))}</span><div><button disabled={page===0} onClick={()=>setPage(p=>Math.max(0,p-1))}>Previous</button><button disabled={page+1>=Math.ceil(explorerRows.length/10)} onClick={()=>setPage(p=>p+1)}>Next</button></div></div>
      </Panel>
    </section>
    {f.lastCp && <section className="mr-block"><Panel title="Last contact point" subtitle="Latest contact-point field values in the selected records"><div className="mr-table-wrap"><table className="mr-table"><thead><tr>{[f.employeeName,f.team,f.zone,f.lastCp].filter(Boolean).map(c=><th key={c}>{c}</th>)}</tr></thead><tbody>{lastCpRows.map((r,i)=><tr key={i}>{[f.employeeName,f.team,f.zone,f.lastCp].filter(Boolean).map(c=><td key={c}>{clean(r[c])}</td>)}</tr>)}</tbody></table></div></Panel></section>}
    <details className="mr-definitions"><summary>Metric definitions & data checks</summary><p>Source: {sourceSheet?.name}. Call attainment is completed calls divided by planned calls. Plan fulfillment counts planned calls completed divided by planned calls. Contact-point rates use total contact points as the denominator. This report only calculates metrics supported by the uploaded workbook.</p></details>
  </main>;
}
