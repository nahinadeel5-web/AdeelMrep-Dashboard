"use client";
import { useMemo, useRef, useState } from "react";
import * as XLSX from "xlsx";
import { Area, Bar, BarChart, CartesianGrid, Cell, ComposedChart, Line, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Activity, ArrowDownToLine, BarChart3, CheckCircle2, Database, Medal, Search, SlidersHorizontal, Sparkles, Trophy, UploadCloud, Users, X } from "lucide-react";
type Row=Record<string,string|number|boolean|null>;
const palette=["#0ca995","#afc6ec","#e79945","#527fd7","#8aa6b8","#c4d5e6"];
const clean=(v:unknown)=>v===null||v===undefined?"":String(v).trim();
const isNum=(v:unknown):v is number=>typeof v==="number"&&Number.isFinite(v);
const numericValue=(row:Row,key:string):number=>{const value=row[key];return typeof value==="number"&&Number.isFinite(value)?value:0};
const fmt=(n:number)=>new Intl.NumberFormat("en",{maximumFractionDigits:1}).format(n);
const norm=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const locationGroup=(value:string)=>{const n=norm(value);if(/off|out|outside|external|non local/.test(n))return "Off Location";if(/on location|on site|local|inside/.test(n)||n==="on")return "On Location";return value||"Unspecified"};
function dateValue(v:unknown){if(v instanceof Date)return v.toISOString().slice(0,10);const s=clean(v);if(!s)return "";if(/^\d{4}[-/]\d{1,2}/.test(s))return s.slice(0,10).replaceAll("/","-");const d=new Date(s);return !Number.isNaN(d.getTime())&&s.length>5?d.toISOString().slice(0,10):""}
function fieldScore(c:string,words:string[]){const n=norm(c);return words.reduce((a,w)=>a+(n.includes(w)?1:0),0)}
function Panel({title,subtitle,children,action}:{title:string;subtitle?:string;children:React.ReactNode;action?:React.ReactNode}){return <section className="panel min-w-0 p-5"><div className="mb-4 flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-bold text-[#17243a]">{title}</h2>{subtitle&&<p className="mt-1 text-xs text-[#89958b]">{subtitle}</p>}</div>{action}</div>{children}</section>}
function Metric({label,value,note,icon}:{label:string;value:string;note:string;icon:React.ReactNode}){return <div className="panel p-4"><div className="flex items-center justify-between gap-2"><span className="text-xs font-semibold text-[#78847b]">{label}</span><span className="grid h-8 w-8 place-items-center rounded-lg bg-[#eff4eb] text-[#3568e8]">{icon}</span></div><div className="mt-3 text-2xl font-bold tracking-tight text-[#17243a]">{value}</div><div className="mt-1 text-[10px] text-[#98a198]">{note}</div></div>}
const axisTick={fontSize:10,fill:"#858b81",fontFamily:"Inter, ui-sans-serif, system-ui"};
const gridStroke="#e5ebf2";
const tooltipStyle={border:"1px solid #e8e1d8",borderRadius:12,boxShadow:"0 14px 38px rgba(49,42,32,.12)",fontSize:12,padding:"11px 14px",background:"#ffffff",color:"#152c46"};

function downloadDashboardReport(fileName:string,columns:string[],rows:Row[]){
 const doc=document.implementation.createHTMLDocument(fileName||"Interactive dashboard");
 const style=doc.createElement("style");
 style.textContent="body{font:14px system-ui;background:#f4f6f2;color:#17243a;margin:0;padding:30px}main{max-width:1200px;margin:auto;background:white;padding:24px;border-radius:16px}pre{white-space:pre-wrap;overflow:auto;background:#f7f9f6;padding:16px;border-radius:10px}";
 doc.head.appendChild(style);
 const rootElement=doc.createElement("main");
 const heading=doc.createElement("h1");
 heading.textContent=fileName||"Interactive dashboard";
 const summary=doc.createElement("p");
 summary.textContent=new Intl.NumberFormat("en").format(rows.length)+" records · "+columns.length+" fields";
 const subheading=doc.createElement("h2");
 subheading.textContent="Exported dashboard data";
 const pre=doc.createElement("pre");
 pre.textContent=JSON.stringify({columns,rows},null,2);
 rootElement.append(heading,summary,subheading,pre);
 doc.body.appendChild(rootElement);
 const html="<!doctype html>"+new XMLSerializer().serializeToString(doc.documentElement);
 const url=URL.createObjectURL(new Blob([html],{type:"text/html;charset=utf-8"}));
 const anchor=document.createElement("a");
 anchor.href=url;
 anchor.download="interactive-dashboard.html";
 anchor.click();
 window.setTimeout(()=>URL.revokeObjectURL(url),1000);
}


type ReportSeries={key:string;label:string;color:string};
function chartStep(value:number){const raw=Math.max(1,value/4),power=Math.pow(10,Math.floor(Math.log10(raw))),unit=raw/power;return (unit<=1?1:unit<=2?2:unit<=5?5:10)*power}
function ReferenceGroupedBars({data,xKey,series}:{data:Record<string,any>[];xKey:string;series:ReportSeries[]}) {
 if(!data.length)return <p className="py-8 text-xs text-[#62758a]">No monthly values are available.</p>;
 const W=660,H=246,L=60,R=12,T=15,B=32,pw=W-L-R,ph=H-T-B,max=Math.max(1,...data.flatMap(d=>series.map(s=>Number(d[s.key]||0)))),step=chartStep(max),top=step*4,gw=pw/data.length,bw=Math.min(35,gw*.3);
 return <div className="chart-wrap"><svg className="reference-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={series.map(s=>s.label).join(" and ")+" by "+xKey}>
 {Array.from({length:5},(_,i)=>{const y=T+ph-ph*i/4;return <g key={i}><line x1={L} y1={y} x2={W-R} y2={y} stroke="#e1e8f0"/><text x={L-10} y={y+4} textAnchor="end" fontSize="12" fill="#62758a">{fmt(step*i)}</text></g>})}
 {data.map((d,i)=>{const gx=L+gw*(i+.5),offsets=series.length===2?[-bw-2,2]:series.map((_,j)=>(j-(series.length-1)/2)*(bw+3));return <g key={String(d[xKey])}>{series.map((s,j)=>{const v=Math.max(0,Number(d[s.key]||0)),h=ph*v/top,x=gx+(offsets[j]??0);return <rect key={s.key} x={x} y={T+ph-h} width={bw} height={Math.max(1,h)} rx="4" fill={s.color}><title>{String(d[xKey])} · {s.label}: {fmt(v)}</title></rect>})}<text x={gx} y={H-7} textAnchor="middle" fontSize="12" fill="#62758a">{String(d[xKey])}</text></g>})}
 </svg></div>;
}
function ReferenceLineChart({data,xKey,series}:{data:Record<string,any>[];xKey:string;series:ReportSeries[]}) {
 if(!data.length||!series.length)return <p className="py-8 text-xs text-[#62758a]">No trend values are available.</p>;
 const W=640,H=242,L=57,R=14,T=22,B=31,pw=W-L-R,ph=H-T-B,all=data.flatMap(d=>series.map(s=>Number(d[s.key]||0))),vmin=Math.min(0,...all),vmax=Math.max(10,...all);
 let step=10,ymin=Math.max(0,Math.floor(vmin/step)*step),ymax=Math.ceil(vmax/step)*step;
 if(ymax-ymin<20){ymin=Math.max(0,ymin-step);ymax+=step}
 const xpos=(i:number)=>data.length===1?L+pw/2:L+pw*i/(data.length-1),ypos=(v:number)=>T+ph-ph*(v-ymin)/(ymax-ymin);
 return <div className="chart-wrap"><svg className="reference-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={series.map(s=>s.label).join(" and ")+" by "+xKey}>
 {Array.from({length:Math.floor((ymax-ymin)/step)+1},(_,i)=>{const v=ymin+step*i,y=ypos(v);return <g key={i}><line x1={L} y1={y} x2={W-R} y2={y} stroke="#e1e8f0"/><text x={L-10} y={y+4} textAnchor="end" fontSize="12" fill="#62758a">{v}%</text></g>})}
 {series.map(s=>{const points=data.map((d,i)=>xpos(i)+","+ypos(Number(d[s.key]||0))).join(" ");return <g key={s.key}><polyline points={points} fill="none" stroke={s.color} strokeWidth="2.7" strokeLinejoin="round" strokeLinecap="round"/>{data.map((d,i)=>{const v=Number(d[s.key]||0),x=xpos(i),y=ypos(v);return <g key={String(d[xKey])}><circle cx={x} cy={y} r="4.7" fill={s.color} stroke="#fff" strokeWidth="1.5"><title>{s.label} · {String(d[xKey])}: {v.toFixed(1)}%</title></circle><text x={x} y={y-10} textAnchor="middle" fontSize="11.5" fontWeight="bold" fill={s.color}>{v.toFixed(1)}%</text></g>})}</g>})}
 {data.map((d,i)=><text key={String(d[xKey])} x={xpos(i)} y={H-7} textAnchor="middle" fontSize="12" fill="#62758a">{String(d[xKey])}</text>)}
 </svg></div>;
}
function ReferenceStackedBars({data}:{data:{day:string;on:number;off:number}[]}) {
 if(!data.length)return <p className="py-8 text-xs text-[#62758a]">No daily critical-point data is available.</p>;
 const W=660,H=246,L=60,R=12,T=15,B=38,pw=W-L-R,ph=H-T-B,max=Math.max(1,...data.map(d=>d.on+d.off)),step=chartStep(max),top=step*4,gw=pw/data.length,bw=Math.min(28,gw*.62);
 return <div className="chart-wrap"><svg className="reference-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Daily critical contact points by location">
 {Array.from({length:5},(_,i)=>{const y=T+ph-ph*i/4;return <g key={i}><line x1={L} y1={y} x2={W-R} y2={y} stroke="#e1e8f0"/><text x={L-10} y={y+4} textAnchor="end" fontSize="12" fill="#62758a">{fmt(step*i)}</text></g>})}
 {data.map((d,i)=>{const x=L+gw*(i+.5)-bw/2,ho=ph*d.on/top,hf=ph*d.off/top;return <g key={d.day}><rect x={x} y={T+ph-ho} width={bw} height={Math.max(0,ho)} rx="3" fill="#0ca995"><title>{d.day} · On Location: {fmt(d.on)}</title></rect><rect x={x} y={T+ph-ho-hf} width={bw} height={Math.max(0,hf)} rx="3" fill="#e79945"><title>{d.day} · Off Location: {fmt(d.off)}</title></rect><text x={x+bw/2} y={H-7} textAnchor="middle" fontSize="10" fill="#62758a">{d.day.slice(-2)}</text></g>})}
 </svg></div>;
}

export default function Dashboard(){
 const input=useRef<HTMLInputElement>(null);
 const [rows,setRows]=useState<Row[]>([]),[columns,setColumns]=useState<string[]>([]),[fileName,setFileName]=useState("");
 const [filters,setFilters]=useState<Record<string,string>>({}),[search,setSearch]=useState(""),[progress,setProgress]=useState(0),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const [page,setPage]=useState(0),[showAllFields,setShowAllFields]=useState(false),[selectedMeasure,setSelectedMeasure]=useState(""),[selectedDimension,setSelectedDimension]=useState(""),[showControls,setShowControls]=useState(false);
 const [brief,setBrief]=useState(""),[appliedBrief,setAppliedBrief]=useState("");
 const [aiPlan,setAiPlan]=useState<{title:string;dimensions:string[];measures:string[];sections:{title:string;dimension:string;measure:string;chart:string;reason:string}[];insights:string[]}|null>(null);
 const [aiBusy,setAiBusy]=useState(false),[aiError,setAiError]=useState("");
 const [pendingMerge,setPendingMerge]=useState<{fileName:string;rows:Row[];columns:string[];mapped:Record<string,string>;newColumns:string[];duplicates:number}|null>(null);
 const workerParse=(file:File)=>new Promise<{rows:Row[];columns:string[]}>((resolve,reject)=>{const worker=new Worker(new URL("../workers/workbook.worker.ts",import.meta.url));worker.onmessage=(e:MessageEvent)=>{if(e.data.type==="progress"){setProgress(e.data.value);return}worker.terminate();e.data.type==="error"?reject(new Error(e.data.message)):resolve(e.data)};worker.onerror=()=>{worker.terminate();reject(new Error("Workbook parsing stopped. Try closing other browser tabs."))};file.arrayBuffer().then(buffer=>worker.postMessage({buffer},[buffer])).catch(reject)});
 function buildMergePreview(incoming:{rows:Row[];columns:string[]},name:string){
  const existingByNorm=new Map(columns.map(c=>[norm(c),c]));
  const mapped:Record<string,string>={};const newColumns:string[]=[];
  incoming.columns.forEach(c=>{const match=existingByNorm.get(norm(c));if(match)mapped[c]=match;else{mapped[c]=c;newColumns.push(c)}});
  const union=[...columns,...newColumns];
  const signature=(r:Row)=>union.map(c=>norm(clean(r[c]))).join("\\u241f");
  const seen=new Set(rows.map(signature));let duplicates=0;
  incoming.rows.forEach(r=>{const candidate:Row={};incoming.columns.forEach(c=>candidate[mapped[c]]=r[c]??null);if(seen.has(signature(candidate)))duplicates++;else seen.add(signature(candidate))});
  setPendingMerge({fileName:name,rows:incoming.rows,columns:incoming.columns,mapped,newColumns,duplicates});
 }
 async function upload(file?:File){if(!file)return;if(file.size>300*1024*1024){setMessage("File exceeds the 300 MB target size.");return}setBusy(true);setProgress(0);setMessage("");try{const data=await workerParse(file);if(!data.rows.length)throw new Error("No data rows were found.");if(rows.length){buildMergePreview(data,file.name);setMessage("New file analysed. Review the merge preview before adding its records.");}else{setRows(data.rows);setColumns(data.columns);setFileName(file.name);setFilters({});setSearch("");setPage(0);setSelectedMeasure("");setSelectedDimension("");setMessage("Analysis complete. "+fmt(data.rows.length)+" records and "+data.columns.length+" fields detected.")}}catch(e){setMessage(e instanceof Error?e.message:"Could not analyse this workbook.")}finally{setBusy(false);setProgress(0);if(input.current)input.current.value=""}}
 function applyMerge(){if(!pendingMerge)return;const {rows:incoming,columns:incomingColumns,mapped,newColumns,fileName:incomingName}=pendingMerge;const mergedColumns=[...columns,...newColumns];const signature=(r:Row)=>mergedColumns.map(c=>norm(clean(r[c]))).join("\\u241f");const seen=new Set(rows.map(signature));const additions:Row[]=[];let skipped=0;incoming.forEach(source=>{const candidate:Row={};incomingColumns.forEach(c=>candidate[mapped[c]]=source[c]??null);const key=signature(candidate);if(seen.has(key)){skipped++;return}seen.add(key);additions.push(candidate)});setRows(current=>[...current,...additions]);setColumns(mergedColumns);setFileName(current=>current+" + "+incomingName);setFilters({});setSearch("");setPage(0);setSelectedMeasure("");setSelectedDimension("");setPendingMerge(null);setMessage("Added "+fmt(additions.length)+" records from "+incomingName+". Skipped "+fmt(skipped)+" exact duplicate rows.");}
 const numericCols=useMemo(()=>columns.filter(c=>{const values=rows.map(r=>r[c]);const numeric=values.filter(isNum).length;return numeric>=Math.max(1,Math.ceil(rows.length*.55))}),[columns,rows]);
 const categorical=useMemo(()=>columns.filter(c=>!numericCols.includes(c)&&new Set(rows.map(r=>clean(r[c])).filter(Boolean)).size>1&&new Set(rows.map(r=>clean(r[c])).filter(Boolean)).size<=150),[columns,numericCols,rows]);
 const dateCol=useMemo(()=>columns.find(c=>fieldScore(c,["date","month","period","week","day"])>0&&rows.filter(r=>dateValue(r[c])).length>=Math.max(2,Math.ceil(rows.length*.25)))||columns.find(c=>rows.filter(r=>dateValue(r[c])).length>=Math.max(2,Math.ceil(rows.length*.6))),[columns,rows]);
 const teamCol=useMemo(()=>columns.find(c=>fieldScore(c,["team","sales rep","representative","territory","group","unit","district","branch"])>0&&categorical.includes(c))||columns.find(c=>fieldScore(c,["rep","employee","staff","owner"])>0&&categorical.includes(c)),[columns,categorical]);
 const dimensionCols=useMemo(()=>categorical.filter(c=>c!==dateCol).sort((a,b)=>{const score=(c:string)=>fieldScore(c,["team","month","zone","region","area","branch","territory","employee","rep","status","product","category","department"]);return score(b)-score(a)}),[categorical,dateCol]);
 const filtered=useMemo(()=>rows.filter(r=>Object.entries(filters).every(([c,v])=>!v||clean(r[c])===v)&&columns.every(c=>!search||clean(r[c]).toLowerCase().includes(search.toLowerCase()))),[rows,filters,search,columns]);
 const suggestedMeasure=useMemo(()=>[...numericCols].sort((a,b)=>{const score=(c:string)=>fieldScore(c,["actual","completed","sales","revenue","amount","achievement","attainment","calls","volume","quantity","score","total"])*3-fieldScore(c,["id","code","year","month","day","target","planned","budget"]);return score(b)-score(a)})[0],[numericCols]);
 const measure=numericCols.includes(selectedMeasure)?selectedMeasure:(aiPlan?.measures.find(c=>numericCols.includes(c))||suggestedMeasure);
 const sum=measure?filtered.reduce((a,r)=>a+numericValue(r,measure),0):0;
 const average=measure?sum/Math.max(1,filtered.filter(r=>isNum(r[measure])).length):0;
 const distinctGroups=categoryCol?new Set(filtered.map(r=>clean(r[categoryCol])).filter(Boolean)).size:0;
 const isMrepLike=Boolean((plannedCol&&completedCol)||cpCol||criticalCol||onTimeCol||onLocationCpCol);
 const measurePairs=useMemo(()=>{
  const actualWords=["actual","completed","complete","achieved","done","delivered","visited","attended"];
  const planWords=["planned","plan","target","budget","expected","scheduled"];
  const actuals=numericCols.filter(c=>actualWords.some(w=>norm(c).includes(w))&&!planWords.some(w=>norm(c).includes(w)));
  const plans=numericCols.filter(c=>planWords.some(w=>norm(c).includes(w)));
  return actuals.map(actual=>{
   const a=norm(actual).replace(/actual|completed|complete|achieved|done|delivered|visited|attended/g,"").replace(/calls?/g,"").trim();
   const planned=plans.map(plan=>({plan,score:fieldScore(plan,["call","visit","sale","order","meeting","target","plan"])+(a&&norm(plan).includes(a)?4:0)})).sort((x,y)=>y.score-x.score)[0];
   return planned?{actual,planned:planned.plan}:null;
  }).filter((x):x is {actual:string;planned:string}=>Boolean(x));
 },[numericCols]);
 const performanceMetrics=useMemo(()=>measurePairs.map(pair=>{
  const planned=filtered.reduce((n,r)=>n+numericValue(r,pair.planned),0);
  const actual=filtered.reduce((n,r)=>n+numericValue(r,pair.actual),0);
  return {...pair,plannedTotal:planned,actualTotal:actual,attainment:planned?actual/planned*100:0};
 }).filter(x=>x.plannedTotal!==0||x.actualTotal!==0),[measurePairs,filtered]);

 const dateTrend=useMemo(()=>{if(!dateCol)return[];const m=new Map<string,{label:string;records:number;value:number}>();for(const r of filtered){const d=dateValue(r[dateCol])||clean(r[dateCol]);if(!d)continue;const k=d.length>=7?d.slice(0,7):d;const x=m.get(k)||{label:k,records:0,value:0};x.records++;if(measure)x.value+=numericValue(r,measure);m.set(k,x)}return [...m.values()].sort((a,b)=>a.label.localeCompare(b.label)).slice(-24)},[filtered,dateCol,measure]);
 const categoryCol=dimensionCols.includes(selectedDimension)?selectedDimension:dimensionCols[0];
 const groupCol=teamCol||categoryCol;
 const pairedComparison=useMemo(()=>{
  const dimension=teamCol||categoryCol;
  if(!dimension||!measurePairs.length)return [];
  const pair=measurePairs[0],groups=new Map<string,{name:string;planned:number;actual:number}>();
  filtered.forEach(r=>{const name=clean(r[dimension])||"Unassigned";const x=groups.get(name)||{name,planned:0,actual:0};x.planned+=numericValue(r,pair.planned);x.actual+=numericValue(r,pair.actual);groups.set(name,x)});
  return [...groups.values()].sort((a,b)=>b.actual-a.actual).slice(0,12);
 },[teamCol,categoryCol,measurePairs,filtered]);
 const distribution=useMemo(()=>{if(!categoryCol)return[];const m=new Map<string,number>();filtered.forEach(r=>{const k=clean(r[categoryCol])||"Blank";m.set(k,(m.get(k)||0)+1)});return [...m].map(([name,value])=>({name,value})).sort((a,b)=>b.value-a.value).slice(0,10)},[filtered,categoryCol]);
 const comparisons=useMemo(()=>{const dim=teamCol||categoryCol;if(!dim)return[];const m=new Map<string,{name:string;records:number;value:number}>();filtered.forEach(r=>{const k=clean(r[dim])||"Blank";const x=m.get(k)||{name:k,records:0,value:0};x.records++;if(measure)x.value+=numericValue(r,measure);m.set(k,x)});return [...m.values()].sort((a,b)=>b.value-a.value).slice(0,20)},[filtered,teamCol,categoryCol,measure]);
 const leaderboard=useMemo(()=>{if(!teamCol)return[];const m=new Map<string,{name:string;records:number;total:number;average:number}>();filtered.forEach(r=>{const k=clean(r[teamCol])||"Unassigned";const x=m.get(k)||{name:k,records:0,total:0,average:0};x.records++;if(measure)x.total+=numericValue(r,measure);m.set(k,x)});return [...m.values()].map(x=>({...x,average:x.records?x.total/x.records:0})).sort((a,b)=>b.total-a.total)},[filtered,teamCol,measure]);
 const requestedDimensions=useMemo(()=>{
  if(aiPlan?.dimensions.length)return aiPlan.dimensions.filter(c=>dimensionCols.includes(c));
  const prompt=norm(appliedBrief);
  const broad=/\b(all|every|everything|comprehensive|complete|full|detailed|many|more)\b/.test(prompt);
  const intents=[
   {words:["team","teams","group","department","squad"],fields:["team","group","department","rep"]},
   {words:["zone","zones","region","regional","area","territory"],fields:["zone","region","area","territory","district"]},
   {words:["employee","employees","staff","person","people","performer","representative"],fields:["employee","staff","person","name","rep","owner"]},
   {words:["product","products","item","category","brand"],fields:["product","item","category","brand"]},
   {words:["status","critical","quality","location","ontime"],fields:["status","critical","quality","location","on time"]},
   {words:["month","monthly","date","trend","time","daily","weekly"],fields:["month","date","period","week","day"]}
  ];
  const words=prompt.split(" ").filter(Boolean);
  const scored=dimensionCols.map((field,index)=>{
   const name=norm(field);
   const direct=words.reduce((n,w)=>n+(w.length>2&&(name.includes(w)||w.includes(name))?4:0),0);
   const semantic=intents.reduce((n,intent)=>n+(intent.words.some(w=>prompt.includes(w))&&intent.fields.some(w=>name.includes(w))?6:0),0);
   return {field,index,score:direct+semantic};
  }).sort((a,b)=>b.score-a.score||a.index-b.index);
  const matched=scored.filter(x=>x.score>0);
  return (matched.length?matched:scored).slice(0,broad?8:5).map(x=>x.field);
 },[dimensionCols,appliedBrief,aiPlan]);
 const extraBreakdowns=useMemo(()=>requestedDimensions.filter(c=>c!==categoryCol&&c!==teamCol).map(field=>{
  const m=new Map<string,{name:string;records:number;total:number}>();
  filtered.forEach(r=>{const name=clean(r[field])||"Blank";const x=m.get(name)||{name,records:0,total:0};x.records++;if(measure)x.total+=numericValue(r,measure);m.set(name,x)});
  return {field,data:[...m.values()].sort((a,b)=>(measure?b.total-a.total:b.records-a.records)).slice(0,10)};
 }),[requestedDimensions,categoryCol,teamCol,filtered,measure]);
 const rankingColumn=useMemo(()=>columns.find(c=>!numericCols.includes(c)&&fieldScore(c,["employee","staff","person","representative","rep","agent","officer","name"])>0&&new Set(rows.map(r=>clean(r[c])).filter(Boolean)).size>1)||"",[columns,numericCols,rows]);
 const rankings=useMemo(()=>{
  if(!rankingColumn||!measure)return [];
  const groups=new Map<string,{name:string;records:number;total:number}>();
  filtered.forEach(r=>{const name=clean(r[rankingColumn]);if(!name)return;const x=groups.get(name)||{name,records:0,total:0};x.records++;x.total+=numericValue(r,measure);groups.set(name,x)});
  return [...groups.values()].sort((a,b)=>b.total-a.total);
 },[rankingColumn,measure,filtered]);
 const wantsRankings=/\b(top|bottom|rank|ranking|performer|employee|staff)\b/.test(norm(appliedBrief));

 const zoneCol=useMemo(()=>columns.find(c=>fieldScore(c,["zone","region","territory","area","district"])>0&&categorical.includes(c))||"",[columns,categorical]);
 const statusCol=useMemo(()=>columns.find(c=>fieldScore(c,["status","location","type","category","channel","class"])>0&&categorical.includes(c))||"",[columns,categorical]);
 const monthlyPairTrend=useMemo(()=>{
  if(!dateCol||!measurePairs.length)return [];
  const pair=measurePairs[0],groups=new Map<string,{label:string;planned:number;actual:number}>();
  filtered.forEach(r=>{const raw=dateValue(r[dateCol])||clean(r[dateCol]);if(!raw)return;const key=raw.length>=7?raw.slice(0,7):raw;const x=groups.get(key)||{label:key,planned:0,actual:0};x.planned+=numericValue(r,pair.planned);x.actual+=numericValue(r,pair.actual);groups.set(key,x)});
  return [...groups.values()].sort((a,b)=>a.label.localeCompare(b.label)).slice(-18).map(x=>({...x,attainment:x.planned?x.actual/x.planned*100:0}));
 },[dateCol,measurePairs,filtered]);
 const dailyTrend=useMemo(()=>{
  if(!dateCol||!measure)return [];
  const groups=new Map<string,{label:string;value:number}>();
  filtered.forEach(r=>{const raw=dateValue(r[dateCol]);if(!raw)return;const x=groups.get(raw)||{label:raw,value:0};x.value+=numericValue(r,measure);groups.set(raw,x)});
  return [...groups.values()].sort((a,b)=>a.label.localeCompare(b.label)).slice(-21);
 },[dateCol,measure,filtered]);
 const stackedTrend=useMemo(()=>{
  if(!dateCol||!statusCol||!measure)return {keys:[] as string[],data:[] as Record<string,string|number>[]};
  const keys=[...new Set(filtered.map(r=>clean(r[statusCol])).filter(Boolean))].slice(0,4);
  if(keys.length<2)return {keys:[] as string[],data:[] as Record<string,string|number>[]};
  const groups=new Map<string,Record<string,string|number>>();
  filtered.forEach(r=>{const raw=dateValue(r[dateCol])||clean(r[dateCol]);if(!raw)return;const label=raw.length>=7?raw.slice(0,7):raw;const key=clean(r[statusCol]);if(!keys.includes(key))return;const x=groups.get(label)||Object.fromEntries([["label",label],...keys.map(k=>[k,0])]) as Record<string,string|number>;x[key]=Number(x[key]||0)+numericValue(r,measure);groups.set(label,x)});
  return {keys,data:[...groups.values()].sort((a,b)=>String(a.label).localeCompare(String(b.label))).slice(-18)};
 },[dateCol,statusCol,measure,filtered]);
 const zoneComparison=useMemo(()=>{
  if(!zoneCol)return [];
  const m=new Map<string,{name:string;records:number;value:number}>();
  filtered.forEach(r=>{const name=clean(r[zoneCol])||"Unassigned";const x=m.get(name)||{name,records:0,value:0};x.records++;if(measure)x.value+=numericValue(r,measure);m.set(name,x)});
  return [...m.values()].sort((a,b)=>b.value-a.value);
 },[zoneCol,filtered,measure]);


 const findField=(words:string[],numericOnly=false)=>columns.find(c=>fieldScore(c,words)>0&&(!numericOnly||numericCols.includes(c)))||"";
 const plannedCol=measurePairs[0]?.planned||findField(["planned calls","calls planned","call plan","target calls","planned"],true);
 const completedCol=measurePairs[0]?.actual||findField(["completed calls","calls completed","actual calls","calls done","completed"],true);
 const plannedCompletedCol=numericCols.find(c=>c!==plannedCol&&fieldScore(c,["planned calls completed","planned call completed","planned completed calls","planned completed","planned calls done"])>0)||"";
 const employeeCol=findField(["employee name","staff name","employee","officer name","representative","agent","employee id"]);
 const cpCol=findField(["last contact point","contact point","last cp","cp name","point name"]);
 const criticalCol=findField(["critical cp","critical contact","critical point","cp critical","critical status","critical flag","is critical"]);
 const locationCol=findField(["location status","cp location","on off location","location type","on location","off location","local out","on off","locality"]);
 const qualityCol=findField(["contact point quality","cp quality","quality score","record quality","data quality"],true);
 const onTimeCol=findField(["on time cp","on-time cp","ontime cp","on time contact points"],true);
 const onLocationCpCol=findField(["on location cp","on-location cp","on location contact points"],true);
 const totalCpCol=findField(["total cp","total contact points","contact points total"],true);
 const onLocationCallCol=findField(["on location call","on-location call","on location calls"],true);
 const criticalRows=useMemo(()=>{if(!criticalCol)return [];return filtered.filter(r=>{const raw=r[criticalCol];if(isNum(raw))return raw>0;const value=clean(raw).toLowerCase();return /^(yes|y|true|critical|flagged|1|on)$/.test(value)})},[filtered,criticalCol]);
 const criticalIsNumeric=Boolean(criticalCol&&numericCols.includes(criticalCol));
 const criticalTotal=criticalCol?(criticalIsNumeric?filtered.reduce((n,r)=>n+Math.max(0,numericValue(r,criticalCol)),0):criticalRows.length):0;
 const monthlyScorecard=useMemo(()=>{
  if(!dateCol)return [];
  const m=new Map<string,{month:string;planned:number;completed:number;plannedCompleted:number;records:number;critical:number;onTime:number;onLocation:number;totalCp:number;onLocationCalls:number}>();
  filtered.forEach(r=>{const raw=dateValue(r[dateCol])||clean(r[dateCol]);if(!raw)return;const key=raw.length>=7?raw.slice(0,7):raw;const x=m.get(key)||{month:key,planned:0,completed:0,plannedCompleted:0,records:0,critical:0,onTime:0,onLocation:0,totalCp:0,onLocationCalls:0};x.records++;if(plannedCol)x.planned+=numericValue(r,plannedCol);if(completedCol)x.completed+=numericValue(r,completedCol);if(plannedCompletedCol)x.plannedCompleted+=numericValue(r,plannedCompletedCol);if(onTimeCol)x.onTime+=numericValue(r,onTimeCol);if(onLocationCpCol)x.onLocation+=numericValue(r,onLocationCpCol);if(totalCpCol)x.totalCp+=numericValue(r,totalCpCol);if(onLocationCallCol)x.onLocationCalls+=numericValue(r,onLocationCallCol);if(criticalCol){const v=r[criticalCol];x.critical+=isNum(v)?Math.max(0,v):(/^(yes|y|true|critical|flagged|1|on)$/i.test(clean(v))?1:0)}m.set(key,x)});
  return [...m.values()].sort((a,b)=>a.month.localeCompare(b.month)).map(x=>({...x,attainment:x.planned?x.completed/x.planned*100:0,planFulfillment:x.planned?x.plannedCompleted/x.planned*100:0,unplannedCompleted:Math.max(0,x.completed-x.plannedCompleted),onTimeRate:x.totalCp?x.onTime/x.totalCp*100:0,onLocationRate:x.totalCp?x.onLocation/x.totalCp*100:0,onLocationCallRate:x.completed?x.onLocationCalls/x.completed*100:0}));
 },[filtered,dateCol,plannedCol,completedCol,plannedCompletedCol,criticalCol,onTimeCol,onLocationCpCol,totalCpCol,onLocationCallCol]);
 const monthlyQuality=useMemo(()=>{if(!dateCol||!totalCpCol||(!onTimeCol&&!onLocationCpCol))return [];const m=new Map<string,{month:string;onTime:number;onLocation:number;total:number}>();filtered.forEach(r=>{const raw=dateValue(r[dateCol])||clean(r[dateCol]);if(!raw)return;const month=raw.length>=7?raw.slice(0,7):raw;const x=m.get(month)||{month,onTime:0,onLocation:0,total:0};x.total+=numericValue(r,totalCpCol);if(onTimeCol)x.onTime+=numericValue(r,onTimeCol);if(onLocationCpCol)x.onLocation+=numericValue(r,onLocationCpCol);m.set(month,x)});return [...m.values()].sort((a,b)=>a.month.localeCompare(b.month)).map(x=>({...x,onTimeRate:x.total?x.onTime/x.total*100:0,onLocationRate:x.total?x.onLocation/x.total*100:0}))},[dateCol,totalCpCol,onTimeCol,onLocationCpCol,filtered]);
 const dailyCritical=useMemo(()=>{
  if(!dateCol||!criticalRows.length)return [];
  const m=new Map<string,{day:string;on:number;off:number}>();
  criticalRows.forEach(r=>{const d=dateValue(r[dateCol])||clean(r[dateCol]);if(!d)return;const x=m.get(d)||{day:d,on:0,off:0};const loc=locationGroup(locationCol?clean(r[locationCol]):""),qty=criticalIsNumeric?Math.max(0,numericValue(r,criticalCol)):1;if(loc==="Off Location")x.off+=qty;else x.on+=qty;m.set(d,x)});
  return [...m.values()].sort((a,b)=>a.day.localeCompare(b.day)).slice(-31);
 },[dateCol,criticalRows,locationCol,criticalIsNumeric,criticalCol]);
 const teamScorecard=useMemo(()=>{
  if(!groupCol)return [];
  const m=new Map<string,{team:string;records:number;planned:number;completed:number;plannedCompleted:number;critical:number}>();
  filtered.forEach(r=>{const name=clean(r[groupCol])||"Unassigned";const x=m.get(name)||{team:name,records:0,planned:0,completed:0,plannedCompleted:0,critical:0};x.records++;if(plannedCol)x.planned+=numericValue(r,plannedCol);if(completedCol)x.completed+=numericValue(r,completedCol);if(plannedCompletedCol)x.plannedCompleted+=numericValue(r,plannedCompletedCol);if(criticalCol){const v=r[criticalCol];x.critical+=isNum(v)?Math.max(0,v):(/^(yes|y|true|critical|flagged|1|on)$/i.test(clean(v))?1:0)}m.set(name,x)});
  return [...m.values()].sort((a,b)=>b.completed-a.completed).map(x=>({...x,attainment:x.planned?x.completed/x.planned*100:0,planFulfillment:x.planned?x.plannedCompleted/x.planned*100:0}));
 },[filtered,groupCol,plannedCol,completedCol,plannedCompletedCol,criticalCol]);
 const zoneScorecard=useMemo(()=>{
  if(!zoneCol)return [];
  const m=new Map<string,{zone:string;records:number;planned:number;completed:number}>();
  filtered.forEach(r=>{const name=clean(r[zoneCol])||"Unassigned";const x=m.get(name)||{zone:name,records:0,planned:0,completed:0};x.records++;if(plannedCol)x.planned+=numericValue(r,plannedCol);if(completedCol)x.completed+=numericValue(r,completedCol);m.set(name,x)});
  return [...m.values()].sort((a,b)=>b.completed-a.completed).map(x=>({...x,attainment:x.planned?x.completed/x.planned*100:0}));
 },[filtered,zoneCol,plannedCol,completedCol]);
 const locationMix=useMemo(()=>{if(!locationCol)return[];const m=new Map<string,number>();criticalRows.forEach(r=>{const k=locationGroup(clean(r[locationCol])),qty=criticalIsNumeric?Math.max(0,numericValue(r,criticalCol)):1;m.set(k,(m.get(k)||0)+qty)});return [...m].map(([name,value])=>({name,value}))},[criticalRows,locationCol,criticalIsNumeric,criticalCol]);
 const locationTotal=locationMix.reduce((n,x)=>n+x.value,0);
 const onLocationShare=locationTotal?((locationMix.find(x=>x.name==="On Location")?.value||0)/locationTotal*100):0;
 const callTotal=completedCol?filtered.reduce((n,r)=>n+numericValue(r,completedCol),0):0;
 const plannedTotal=plannedCol?filtered.reduce((n,r)=>n+numericValue(r,plannedCol),0):0;
 const plannedCompletedTotal=plannedCompletedCol?filtered.reduce((n,r)=>n+numericValue(r,plannedCompletedCol),0):0;
 const attainment=plannedTotal?callTotal/plannedTotal*100:0;
 const callMix=plannedCompletedCol&&completedCol?[{name:"Planned",value:plannedCompletedTotal},{name:"Unplanned",value:Math.max(0,callTotal-plannedCompletedTotal)}].filter(x=>x.value>0):[];
 const contactQuality=qualityCol?filtered.reduce((n,r)=>n+numericValue(r,qualityCol),0)/Math.max(1,filtered.filter(r=>isNum(r[qualityCol])).length):0;
 const totalCp=totalCpCol?filtered.reduce((n,r)=>n+numericValue(r,totalCpCol),0):0;
 const onTimeRate=onTimeCol&&totalCp?filtered.reduce((n,r)=>n+numericValue(r,onTimeCol),0)/totalCp*100:0;
 const onLocationCpRate=onLocationCpCol&&totalCp?filtered.reduce((n,r)=>n+numericValue(r,onLocationCpCol),0)/totalCp*100:0;
 const onLocationCallRate=onLocationCallCol&&callTotal?filtered.reduce((n,r)=>n+numericValue(r,onLocationCallCol),0)/callTotal*100:0;
 const lastContactCounts=useMemo(()=>{if(!cpCol)return[];const m=new Map<string,number>();filtered.forEach(r=>{const k=clean(r[cpCol])||"Unspecified";m.set(k,(m.get(k)||0)+1)});return [...m].map(([name,value])=>({name,value})).sort((a,b)=>b.value-a.value).slice(0,8)},[filtered,cpCol]);
 const latestContactRows=useMemo(()=>[...filtered].sort((a,b)=>dateCol?dateValue(b[dateCol]).localeCompare(dateValue(a[dateCol])):0).slice(0,100),[filtered,dateCol]);

 const table=filtered.slice(page*25,(page+1)*25);
 const filtersAvailable=[...new Set([dateCol,...dimensionCols])].filter((x):x is string=>Boolean(x)).slice(0,12);
 function setFilter(c:string,v:string){setFilters(p=>({...p,[c]:v}));setPage(0)}
 function exportXlsx(){const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(filtered),"Filtered data");XLSX.writeFile(wb,"insight-workspace-data.xlsx")}
 function exportDashboard(){
  downloadDashboardReport(fileName,columns,filtered);
  setMessage("Standalone dashboard data report downloaded.");
 }
 async function generateWithAI(){
  if(!brief.trim()||!columns.length)return;
  setAiBusy(true);setAiError("");setAiPlan(null);
  try{
   const response=await fetch("/api/gemini",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({brief:brief.trim(),columns,numericColumns:numericCols,categoricalColumns:categorical,rowCount:rows.length})});
   const result=await response.json();
   if(!response.ok)throw new Error(result.error||"Gemini could not create a dashboard plan.");
   setAiPlan(result);setAppliedBrief(brief.trim());setSelectedMeasure(result.measures?.[0]||"");setSelectedDimension(result.dimensions?.[0]||"");
   setMessage("Gemini created a dashboard plan. All chart values are calculated locally from your workbook.");
  }catch(error){setAiError(error instanceof Error?error.message:"Could not connect to Gemini.");}
  finally{setAiBusy(false);}
 }
 return (
  <main className="min-h-screen dashboard-shell"><header className="sticky top-0 z-30 border-b border-[#e5eae4] bg-white/95 backdrop-blur dashboard-topbar"><div className="mx-auto flex h-[70px] max-w-[1550px] items-center justify-between px-5 lg:px-9 dashboard-topbar-inner"><div className="flex items-center gap-3"><div className="grid h-10 w-10 place-items-center rounded-xl bg-[#3568e8] text-[#d7f49a] dashboard-brand-mark"><Activity size={21}/></div><div><b className="text-sm">Insight Workspace</b><div className="text-[11px] text-[#849087]">Dynamic business intelligence</div></div></div><div className="flex items-center gap-2"><span className="hidden text-xs text-[#819080] sm:block">{rows.length?fmt(rows.length)+" records analysed":"Ready for a workbook"}</span><button onClick={()=>input.current?.click()} className="flex items-center gap-2 rounded-xl bg-[#3568e8] px-4 py-2.5 text-xs font-semibold text-white"><UploadCloud size={15}/> Upload workbook</button><input ref={input} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={e=>upload(e.target.files?.[0])}/></div></div></header>
 <div className="mx-auto max-w-[1550px] px-5 py-7 lg:px-9 dashboard-page">{pendingMerge&&<section className="mb-6 rounded-2xl border border-[#d8e5dc] bg-white p-5 shadow-sm"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#147d78]">Incoming workbook · merge preview</p><h2 className="mt-1 text-xl font-bold text-[#17243a]">Review before adding data</h2><p className="mt-1 text-xs text-[#78847b]">{pendingMerge.fileName} · {fmt(pendingMerge.rows.length)} incoming records</p></div><button onClick={()=>setPendingMerge(null)} className="rounded-lg border px-3 py-2 text-xs font-semibold">Cancel</button></div><div className="mt-4 grid gap-3 sm:grid-cols-3"><div className="rounded-xl bg-[#f5f8f4] p-3"><div className="text-[10px] uppercase text-[#829187]">Matching columns</div><div className="mt-1 text-2xl font-bold text-[#17243a]">{Object.keys(pendingMerge.mapped).length-pendingMerge.newColumns.length}</div></div><div className="rounded-xl bg-[#f5f8f4] p-3"><div className="text-[10px] uppercase text-[#829187]">New columns</div><div className="mt-1 text-2xl font-bold text-[#17243a]">{pendingMerge.newColumns.length}</div></div><div className="rounded-xl bg-[#f5f8f4] p-3"><div className="text-[10px] uppercase text-[#829187]">Exact duplicate rows</div><div className="mt-1 text-2xl font-bold text-[#17243a]">{pendingMerge.duplicates}</div></div></div><div className="mt-4"><p className="mb-2 text-xs font-semibold text-[#526457]">Column mapping</p><div className="max-h-44 overflow-auto rounded-lg border border-[#e7ece6]"><table className="w-full text-left text-xs"><thead className="bg-[#f8faf7] text-[#89958b]"><tr><th className="px-3 py-2">Incoming column</th><th className="px-3 py-2">Will be stored as</th><th className="px-3 py-2">Match</th></tr></thead><tbody>{pendingMerge.columns.map(c=><tr key={c} className="border-t border-[#edf1ed]"><td className="px-3 py-2">{c}</td><td className="px-3 py-2 font-semibold">{pendingMerge.mapped[c]}</td><td className="px-3 py-2">{pendingMerge.newColumns.includes(c)?"New field":"Matched"}</td></tr>)}</tbody></table></div></div><p className="mt-3 text-[11px] leading-5 text-[#78847b]">Rows are appended, matching column names are aligned, new columns are retained, and only exact duplicate rows are skipped. No existing records will be overwritten.</p><div className="mt-4 flex flex-wrap justify-end gap-2"><button onClick={()=>setPendingMerge(null)} className="rounded-xl border border-[#dfe6df] px-4 py-2.5 text-xs font-semibold">Keep current dashboard</button><button onClick={applyMerge} className="rounded-xl bg-[#3568e8] px-4 py-2.5 text-xs font-semibold text-white">Confirm and add records</button></div></section>}{!rows.length?<div className="mx-auto max-w-3xl py-16 text-center"><div className="mx-auto mb-5 grid h-16 w-16 place-items-center rounded-2xl bg-[#eaf2e5] text-[#3568e8]"><Sparkles size={30}/></div><p className="text-xs font-bold uppercase tracking-[.18em] text-[#82927f]">Automatic business intelligence</p><h1 className="mt-3 text-4xl font-bold tracking-tight">Every column has a story.</h1><p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-[#78847b]">Upload a workbook. We inspect its fields and generate the most useful performance views, comparisons, rankings and filters your data supports.</p><button onClick={()=>input.current?.click()} className="mt-7 rounded-xl bg-[#3568e8] px-6 py-3 text-sm font-semibold text-white">Choose Excel or CSV</button><p className="mt-4 text-xs text-[#9aa49b]">Local processing · No paid APIs · 300 MB target</p></div>:<><div className="mb-6 flex flex-wrap items-end justify-between gap-4 dashboard-report-heading"><div><div className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.16em] text-[#7f927c]"><CheckCircle2 size={13}/> Workbook intelligence report</div><h1 className="text-3xl font-bold tracking-tight">{fileName.replace(/\.[^.]+$/,"")}</h1><p className="mt-2 text-sm text-[#879289]">{fmt(filtered.length)} of {fmt(rows.length)} records · {columns.length} fields · {numericCols.length} numeric measures · {categorical.length} dimensions</p></div><div className="flex flex-wrap gap-2"><button onClick={exportXlsx} className="rounded-xl border border-[#dfe6df] bg-white px-3 py-2.5 text-xs font-semibold"><ArrowDownToLine className="mr-1 inline" size={14}/> Excel data</button><button onClick={exportDashboard} className="rounded-xl bg-[#3568e8] px-3 py-2.5 text-xs font-semibold text-white"><ArrowDownToLine className="mr-1 inline" size={14}/> Download dashboard</button><button onClick={()=>input.current?.click()} className="rounded-xl border border-[#dfe6df] bg-white px-3 py-2.5 text-xs font-semibold">Add another file</button></div></div>


 <section className="mb-5 dashboard-control-wrap"><div className="dashboard-control-bar"><div className="flex min-w-0 items-center gap-3"><span className="dashboard-control-icon"><SlidersHorizontal size={16}/></span><div className="min-w-0"><b>Explore this report</b><span>{Object.values(filters).filter(Boolean).length ? Object.values(filters).filter(Boolean).length+" filters active" : "Choose a metric, compare a field or refine the data"}</span></div></div><div className="flex flex-wrap items-center gap-2"><label className="dashboard-inline-field"><span>Metric</span><select value={measure||""} onChange={e=>setSelectedMeasure(e.target.value)}>{numericCols.map(c=><option key={c} value={c}>{c}</option>)}</select></label><label className="dashboard-inline-field"><span>Group</span><select value={categoryCol||""} onChange={e=>setSelectedDimension(e.target.value)}>{dimensionCols.map(c=><option key={c} value={c}>{c}</option>)}</select></label><button className="dashboard-refine-button" onClick={()=>setShowControls(v=>!v)}>{showControls?"Hide filters":"Filters"} <span>{filtersAvailable.length}</span></button><button className="dashboard-reset-button" onClick={()=>{setFilters({});setSearch("");setPage(0);setSelectedMeasure("");setSelectedDimension("")}}>Reset</button></div></div>{showControls&&<div className="dashboard-filter-drawer"><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{filtersAvailable.map(c=><label key={c} className="min-w-0"><span className="mb-1 block truncate text-[10px] font-bold uppercase tracking-wider">{c}</span><select value={filters[c]||""} onChange={e=>setFilter(c,e.target.value)} className="w-full"><option value="">All {c}</option>{[...new Set(rows.map(r=>clean(r[c])).filter(Boolean))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})).map(v=><option key={v} value={v}>{v}</option>)}</select></label>)}</div><label className="dashboard-search"><Search size={15}/><input value={search} onChange={e=>{setSearch(e.target.value);setPage(0)}} placeholder="Search across every field…"/></label></div>}</section>

 {!isMrepLike&&<section className="mb-7 space-y-5">
  <div className="mb-2"><p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#0ca995]">Workbook overview</p><h2 className="mt-1 text-2xl font-bold tracking-tight text-[#152c46]">Your data at a glance</h2><p className="mt-1 text-xs text-[#62758a]">Charts and comparisons are selected from the fields available in this workbook.</p></div>
  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
   <Metric label="Records" value={fmt(filtered.length)} note="Rows in the current selection" icon={<Database size={17}/>} />
   <Metric label={measure||"Numeric total"} value={measure?fmt(sum):"Not available"} note={measure?"Sum of "+measure:"No numeric measure was detected"} icon={<Activity size={17}/>} />
   <Metric label={measure?"Average "+measure:"Numeric measures"} value={measure?fmt(average):fmt(numericCols.length)} note={measure?"Average across numeric records":numericCols.join(", ")||"No numeric fields"} icon={<BarChart3 size={17}/>} />
   <Metric label={categoryCol||"Distinct groups"} value={categoryCol?fmt(distinctGroups):"Not available"} note={categoryCol?"Unique values in "+categoryCol:"No category field was detected"} icon={<Users size={17}/>} />
  </div>
  <div className="grid gap-4 xl:grid-cols-[1.55fr_1fr]">
   <Panel title={dateCol?"Trend over time":"Largest groups"} subtitle={dateCol?"Monthly values from "+dateCol:categoryCol?"Grouped by "+categoryCol:"No date or category field was detected"}>
    {dateCol&&dateTrend.length>0?<ReferenceGroupedBars data={dateTrend.map(x=>({label:x.label,value:measure?x.value:x.records}))} xKey="label" series={[{key:"value",label:measure||"Records",color:"#0ca995"}]}/>:comparisons.length>0?<ReferenceGroupedBars data={comparisons.slice(0,12).map(x=>({label:x.name,value:measure?x.value:x.records}))} xKey="label" series={[{key:"value",label:measure||"Records",color:"#0ca995"}]}/>:<p className="py-8 text-xs text-[#62758a]">A usable date or category field was not detected.</p>}
   </Panel>
   <Panel title="Distribution" subtitle={categoryCol?"Breakdown by "+categoryCol:"Category distribution"}>
    {distribution.length>0?<div className="grid items-center gap-1 sm:grid-cols-[1fr_1fr]"><ResponsiveContainer width="100%" height={210}><PieChart><Pie data={distribution} dataKey="value" nameKey="name" innerRadius={58} outerRadius={82} paddingAngle={2} stroke="none">{distribution.map((x,i)=><Cell key={x.name} fill={["#0ca995","#afc6ec","#e79945","#527fd7","#8aa6b8"][i%5]}/>)}</Pie><Tooltip contentStyle={tooltipStyle}/></PieChart></ResponsiveContainer><div className="space-y-2">{distribution.slice(0,6).map((x,i)=><div key={x.name} className="flex items-center justify-between gap-2 text-[11px]"><span>{x.name}</span><b>{fmt(x.value)}</b></div>)}</div></div>:<p className="py-8 text-xs text-[#62758a]">No suitable category field was detected.</p>}
   </Panel>
  </div>
  {extraBreakdowns.length>0&&<Panel title="Additional breakdowns" subtitle="Other dimensions discovered in the workbook"><div className="grid gap-4 md:grid-cols-2">{extraBreakdowns.slice(0,4).map(group=><div key={group.field}><h3 className="mb-2 text-xs font-bold text-[#152c46]">{group.field}</h3>{group.data.slice(0,6).map(item=><div key={item.name} className="flex items-center justify-between border-b border-[#edf1f5] py-2 text-[11px]"><span>{item.name}</span><b>{measure?fmt(item.total):fmt(item.records)}</b></div>)}</div>)}</div></Panel>}
 </section>}
 {isMrepLike&&(<section className="mb-7 space-y-5">
  <div className="mb-2"><p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#0ca995]">Field performance</p><h2 className="mt-1 text-2xl font-bold tracking-tight text-[#152c46]">Operational performance report</h2><p className="mt-1 text-xs text-[#62758a]">A structured report generated from the fields available in this workbook.</p></div>
  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
   <Metric label={completedCol||"Records"} value={completedCol?fmt(callTotal):fmt(filtered.length)} note={completedCol?"Completed total in the current selection":"Rows in the current selection"} icon={<CheckCircle2 size={17}/>} />
   <Metric label={plannedCol&&completedCol?"Call attainment":measure||"Records"} value={plannedCol&&completedCol?fmt(attainment)+"%":measure?fmt(sum):fmt(filtered.length)} note={plannedCol&&completedCol?fmt(callTotal)+" completed of "+fmt(plannedTotal)+" planned":measure?"Total of "+measure:"Current record count"} icon={<Activity size={17}/>} />
   <Metric label={onTimeCol&&totalCpCol?"On-Time CP":criticalCol?"Critical CP":"Distinct groups"} value={onTimeCol&&totalCpCol?fmt(onTimeRate)+"%":criticalCol?fmt(criticalTotal):fmt(distinctGroups)} note={onTimeCol&&totalCpCol?onTimeCol+" ÷ "+totalCpCol:criticalCol?"Explicitly identified critical contact points":categoryCol?"Unique "+categoryCol+" values":"No group field detected"} icon={<CheckCircle2 size={17}/>} />
   <Metric label={onLocationCpCol&&totalCpCol?"On Location CP":categoryCol||"Average measure"} value={onLocationCpCol&&totalCpCol?fmt(onLocationCpRate)+"%":categoryCol?fmt(distinctGroups):measure?fmt(average):"Not available"} note={onLocationCpCol&&totalCpCol?onLocationCpCol+" ÷ "+totalCpCol:categoryCol?"Distinct values in "+categoryCol:measure?"Average "+measure:"No additional metric detected"} icon={<Users size={17}/>} />
  </div>
  <div className="grid gap-4 xl:grid-cols-[1.55fr_1fr]">
   <Panel title="Call volume" subtitle={plannedCol&&completedCol?"Planned vs completed calls by month":"Monthly record volume · planned/completed fields not both detected"} action={<div className="flex gap-3 text-[11px] text-[#62758a]"><span><i className="mr-1 inline-block h-2 w-2 rounded-sm bg-[#afc6ec]"/>Planned</span><span><i className="mr-1 inline-block h-2 w-2 rounded-sm bg-[#0ca995]"/>Completed</span></div>}>
    {monthlyScorecard.length>0&&plannedCol&&completedCol?<ReferenceGroupedBars data={monthlyScorecard} xKey="month" series={[{key:"planned",label:"Planned",color:"#afc6ec"},{key:"completed",label:"Completed",color:"#0ca995"}]}/>:dateTrend.length>0?<ReferenceGroupedBars data={dateTrend.map(x=>({month:x.label,records:x.records}))} xKey="month" series={[{key:"records",label:"Records",color:"#0ca995"}]}/>:<p className="py-10 text-xs text-[#62758a]">A usable date field was not detected.</p>}
   </Panel>
   <Panel title="Call mix" subtitle={plannedCompletedCol&&completedCol?"Planned and unplanned completed calls":categoryCol?"Distribution by "+categoryCol:"Record composition"}>
    {plannedCompletedCol&&completedCol&&callMix.length>0?<div><div className="flex items-center justify-center gap-6 py-4"><div className="reference-donut" style={{background:"conic-gradient(#0ca995 "+(plannedCompletedTotal/Math.max(1,callTotal)*100)+"%,#ffc477 0)"}}><div className="reference-donut-inner"><b>{fmt(plannedCompletedTotal/Math.max(1,callTotal)*100)}%</b><span>Planned</span></div></div><div className="space-y-4 text-xs">{callMix.map((x,i)=><div key={x.name}><span className="flex items-center gap-2 text-[#62758a]"><i className="h-2 w-2 rounded-sm" style={{background:i===0?"#0ca995":"#ffc477"}}/>{x.name}</span><b className="ml-4 mt-1 block text-lg text-[#152c46]">{fmt(x.value)}</b></div>)}</div></div></div>:distribution.length>0?<div className="grid items-center gap-1 sm:grid-cols-[1fr_1fr]"><ResponsiveContainer width="100%" height={210}><PieChart><Pie data={distribution} dataKey="value" nameKey="name" innerRadius={58} outerRadius={82} paddingAngle={2} stroke="none">{distribution.map((x,i)=><Cell key={x.name} fill={["#0ca995","#afc6ec","#e79945","#527fd7","#8aa6b8"][i%5]}/>)}</Pie><Tooltip contentStyle={tooltipStyle}/></PieChart></ResponsiveContainer><div className="space-y-2">{distribution.slice(0,6).map((x,i)=><div key={x.name} className="flex items-center justify-between gap-2 text-[11px]"><span className="flex min-w-0 items-center gap-2"><i className="h-2 w-2 rounded-full" style={{background:["#0ca995","#afc6ec","#e79945","#527fd7","#8aa6b8"][i%5]}}/>{x.name}</span><b>{fmt(x.value)}</b></div>)}</div></div>:<p className="py-10 text-xs text-[#62758a]">No suitable category field detected.</p>}
    {onLocationCallCol&&<div className="mt-4 border-t border-[#edf1f5] pt-3"><div className="mb-2 flex items-center justify-between text-xs"><span className="font-semibold text-[#62758a]">On Location Call</span><b className="text-[#152c46]">{fmt(onLocationCallRate)}%</b></div><div className="h-[7px] overflow-hidden rounded-full bg-[#e9eff6]"><div className="h-full rounded-full bg-[#0ca995]" style={{width:Math.min(100,Math.max(0,onLocationCallRate))+"%"}}/></div></div>}
   </Panel>
  </div>
  <div className="grid gap-4 xl:grid-cols-2">
   {Boolean(plannedCol&&completedCol)&&(<Panel title="Call attainment & plan fulfilment" subtitle="Monthly completed calls compared with planned calls" action={<div className="flex gap-3 text-[11px] text-[#62758a]"><span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-[#0ca995]"/>Call attainment</span>{plannedCompletedCol&&<span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-[#527fd7]"/>Plan fulfilment</span>}</div>}>
    {monthlyScorecard.length>0&&plannedCol&&completedCol?<ReferenceLineChart data={monthlyScorecard} xKey="month" series={plannedCompletedCol?[{key:"attainment",label:"Call attainment",color:"#0ca995"},{key:"planFulfillment",label:"Plan fulfilment",color:"#527fd7"}]:[{key:"attainment",label:"Call attainment",color:"#0ca995"}]}/>:<p className="py-10 text-xs text-[#62758a]">This chart requires a date, planned and completed fields.</p>}
   </Panel>
   )}
  {Boolean(monthlyQuality.length||qualityCol||lastContactCounts.length)&&(<Panel title="Contact-point quality" subtitle={monthlyQuality.length?"On-time and on-location rates across selected months":qualityCol?"Quality values from "+qualityCol:"Quality indicators detected from available fields"}>
    {monthlyQuality.length>0?<ReferenceLineChart data={monthlyQuality} xKey="month" series={[...(onTimeCol?[{key:"onTimeRate",label:"On-Time CP",color:"#0ca995"}]:[]),...(onLocationCpCol?[{key:"onLocationRate",label:"On Location CP",color:"#e79945"}]:[])]}/>:qualityCol?<div className="space-y-4 pt-2"><div className="text-3xl font-bold text-[#152c46]">{fmt(contactQuality)}</div><div className="h-3 overflow-hidden rounded-full bg-[#edf1f5]"><div className="h-full rounded-full bg-[#0ca995]" style={{width:Math.min(100,Math.max(0,contactQuality))+"%"}}/></div><p className="text-xs text-[#62758a]">Average numeric value across records with a quality score.</p></div>:<p className="py-10 text-xs text-[#62758a]">No numeric quality or contact-point rate fields were identified.</p>}
   {lastContactCounts.length>0&&<div className="mt-3 border-t border-[#edf1f5] pt-3"><p className="mb-2 text-[11px] font-semibold text-[#152c46]">Last contact point</p>{lastContactCounts.slice(0,5).map(x=><div key={x.name} className="flex justify-between border-b border-[#f0f3f6] py-2 text-[11px]"><span>{x.name}</span><b>{fmt(x.value)}</b></div>)}</div>}
   </Panel>
  </div>
  )}
  {Boolean(dateCol)&&(<Panel title="Monthly scorecard" subtitle="Month-by-month planned, completed, attainment and critical contact-point counts">
   {monthlyScorecard.length>0?<div className="overflow-x-auto"><table className="w-full min-w-[1180px] text-left text-xs"><thead><tr><th>Month</th><th className="text-right">Records</th><th className="text-right">Planned</th><th className="text-right">Completed</th><th className="text-right">Attainment</th><th className="text-right">Planned completed</th><th className="text-right">Plan fulfilment</th><th className="text-right">Unplanned completed</th><th className="text-right">On-Time CP</th><th className="text-right">On Location CP</th><th className="text-right">On Location Call</th><th className="text-right">Critical CP</th></tr></thead><tbody>{monthlyScorecard.map(x=><tr key={x.month}><td className="font-semibold">{x.month}</td><td className="text-right">{fmt(x.records)}</td><td className="text-right">{plannedCol?fmt(x.planned):"—"}</td><td className="text-right">{completedCol?fmt(x.completed):"—"}</td><td className="text-right">{plannedCol&&completedCol?fmt(x.attainment)+"%":"—"}</td><td className="text-right">{plannedCompletedCol?fmt(x.plannedCompleted):"—"}</td><td className="text-right">{plannedCompletedCol&&plannedCol?fmt(x.planFulfillment)+"%":"—"}</td><td className="text-right">{plannedCompletedCol&&completedCol?fmt(x.unplannedCompleted):"—"}</td><td className="text-right">{onTimeCol&&totalCpCol?fmt(x.onTimeRate)+"%":"—"}</td><td className="text-right">{onLocationCpCol&&totalCpCol?fmt(x.onLocationRate)+"%":"—"}</td><td className="text-right">{onLocationCallCol?fmt(x.onLocationCallRate)+"%":"—"}</td><td className="text-right">{criticalCol?fmt(x.critical):"—"}</td></tr>)}</tbody></table></div>:<p className="py-8 text-xs text-[#62758a]">A date/month field was not detected, so a monthly scorecard cannot be calculated.</p>}
  </Panel>
  )}
  {Boolean(groupCol)&&(<div className="mb-1"><p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#0ca995]">{teamCol?"Team performance":"Group performance"}</p><h2 className="mt-1 text-xl font-bold text-[#152c46]">{teamCol?"All teams, ranked by completed calls":"Groups ranked by "+(groupCol||"records")}</h2></div>
  {teamScorecard.length>0?<><div className="grid gap-3 sm:grid-cols-3">{teamScorecard.slice(0,3).map((x,i)=><div key={x.team} className="panel p-4"><div className="text-[10px] uppercase tracking-wider text-[#62758a]">{i===0?"Leading team":i===1?"Second place":"Third place"}</div><div className="mt-2 truncate text-lg font-bold text-[#152c46]">{x.team}</div><div className="mt-1 text-sm text-[#0ca995]">{completedCol?fmt(x.completed):fmt(x.records)} {completedCol?"completed":"records"}</div></div>)}</div><Panel title={teamCol?"Team league table":"Group comparison table"} subtitle={"Select a "+(teamCol?"team":"group")+" to filter the full report"}><div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-xs"><thead><tr><th>Rank</th><th>{teamCol?"Team":groupCol||"Group"}</th><th className="text-right">Records</th><th className="text-right">Planned</th><th className="text-right">Completed</th><th className="text-right">Attainment</th><th className="text-right">Planned completed</th><th className="text-right">Plan fulfilment</th><th className="text-right">Critical CP</th></tr></thead><tbody>{teamScorecard.map((x,i)=><tr key={x.team} onClick={()=>{if(groupCol)setFilter(groupCol,x.team)}} className="cursor-pointer"><td>{i+1}</td><td className="font-semibold">{x.team}</td><td className="text-right">{fmt(x.records)}</td><td className="text-right">{plannedCol?fmt(x.planned):"—"}</td><td className="text-right">{completedCol?fmt(x.completed):"—"}</td><td className="text-right">{plannedCol&&completedCol?fmt(x.attainment)+"%":"—"}</td><td className="text-right">{plannedCompletedCol?fmt(x.plannedCompleted):"—"}</td><td className="text-right">{plannedCompletedCol&&plannedCol?fmt(x.planFulfillment)+"%":"—"}</td><td className="text-right">{criticalCol?fmt(x.critical):"—"}</td></tr>)}</tbody></table></div></Panel></>:<Panel title="Team league table" subtitle="Team-level comparison"><p className="py-6 text-xs text-[#62758a]">No team/group column was detected in this workbook.</p></Panel>}
  )}
  {Boolean(zoneCol||qualityCol)&&(<div className="grid gap-4 xl:grid-cols-[1.2fr_1fr]">
   {Boolean(zoneCol)&&(<Panel title="Zone performance" subtitle={zoneCol?"Comparison by "+zoneCol:"Zone comparison"}>
    {zoneScorecard.length>0?<div className="overflow-x-auto"><table className="w-full min-w-[480px] text-left text-xs"><thead><tr><th>Zone</th><th className="text-right">Records</th><th className="text-right">Planned</th><th className="text-right">Completed</th><th className="text-right">Attainment</th></tr></thead><tbody>{zoneScorecard.map(x=><tr key={x.zone} onClick={()=>setFilter(zoneCol,x.zone)} className="cursor-pointer"><td className="font-semibold">{x.zone}</td><td className="text-right">{fmt(x.records)}</td><td className="text-right">{plannedCol?fmt(x.planned):"—"}</td><td className="text-right">{completedCol?fmt(x.completed):"—"}</td><td className="text-right">{plannedCol&&completedCol?fmt(x.attainment)+"%":"—"}</td></tr>)}</tbody></table></div>:<p className="py-7 text-xs text-[#62758a]">No zone/region field was detected.</p>}
   </Panel>
   )}
   {Boolean(qualityCol)&&(<Panel title="Record consistency" subtitle={qualityCol?"Distribution of "+qualityCol:"Data-quality checks"}>
    {qualityCol?<div className="space-y-3">{lastContactCounts.slice(0,6).map(x=><div key={x.name}><div className="mb-1 flex justify-between text-[11px]"><span>{x.name}</span><b>{fmt(x.value)}</b></div><div className="h-2 rounded-full bg-[#edf1f5]"><div className="h-2 rounded-full bg-[#e79945]" style={{width:(x.value/Math.max(1,...lastContactCounts.map(y=>y.value))*100)+"%"}}/></div></div>)}</div>:<p className="py-7 text-xs text-[#62758a]">No explicit record-quality field was found. Completeness checks can be added when source columns are mapped.</p>}
   </Panel>)}
   
  </div>
  )}
  {cpCol&&(<Panel title="Last contact point records" subtitle={cpCol?"Most recent contact-point values grouped by "+cpCol:"Individual contact-point records"}>
   {filtered.length>0&&cpCol?<div className="overflow-x-auto"><table className="w-full min-w-[800px] text-left text-xs"><thead><tr><th>Date</th><th>Employee</th><th>{teamCol?"Team":groupCol||"Group"}</th><th>Zone</th><th>Contact point</th><th>Location</th></tr></thead><tbody>{latestContactRows.map((r,i)=><tr key={i}><td>{dateCol?clean(r[dateCol]):"—"}</td><td>{employeeCol?clean(r[employeeCol]):"—"}</td><td>{teamCol?clean(r[teamCol]):"—"}</td><td>{zoneCol?clean(r[zoneCol]):"—"}</td><td>{cpCol?clean(r[cpCol]):"—"}</td><td>{locationCol?clean(r[locationCol]):"—"}</td></tr>)}</tbody></table></div>:<p className="py-6 text-xs text-[#62758a]">No contact-point field was detected in this workbook.</p>}
  </Panel>)}
  
  {criticalCol&&(<div className="mb-1"><p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#0ca995]">Critical contact points</p><h2 className="mt-1 text-xl font-bold text-[#152c46]">Where attention is concentrated</h2></div>
  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><Metric label="Critical CP records" value={criticalCol?fmt(criticalTotal):"Not available"} note={criticalCol?(criticalIsNumeric?"Sum of the critical CP count field":"Rows explicitly marked critical"):"No explicit critical flag/count field detected"} icon={<Activity size={17}/>} /><Metric label="On-location CP" value={locationCol?fmt(locationMix.filter(x=>/on location/i.test(x.name)).reduce((n,x)=>n+x.value,0)):"Not available"} note={locationCol?"Critical records marked on-location":"Location field not detected"} icon={<CheckCircle2 size={17}/>} /><Metric label="Off-location CP" value={locationCol?fmt(locationMix.filter(x=>/off location/i.test(x.name)).reduce((n,x)=>n+x.value,0)):"Not available"} note={locationCol?"Critical records marked off-location":"Location field not detected"} icon={<Users size={17}/>} /><Metric label="Critical share" value={criticalCol&&!criticalIsNumeric?fmt(criticalRows.length/Math.max(1,filtered.length)*100)+"%":"Not available"} note="Share of filtered records identified as critical" icon={<BarChart3 size={17}/>} /></div>
  <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
   <Panel title="Critical CP by day" subtitle="Stacked daily count by on-location and off-location">
    {dailyCritical.length>0?<ReferenceStackedBars data={dailyCritical}/>:<p className="py-8 text-xs text-[#62758a]">Critical records and a date field are required for this chart.</p>}
   </Panel>
   <Panel title="Location status" subtitle="Critical contact-point distribution">
    {locationMix.length>0?<div className="flex items-center justify-center gap-6 py-4"><div className="reference-donut" style={{background:"conic-gradient(#0ca995 "+onLocationShare+"%,#e79945 0)"}}><div className="reference-donut-inner"><b>{fmt(onLocationShare)}%</b><span>On Location</span></div></div><div className="space-y-3 text-xs">{locationMix.map((x,i)=><div key={x.name}><span className="flex items-center gap-2 text-[#62758a]"><i className="h-2 w-2 rounded-sm" style={{background:x.name==="On Location"?"#0ca995":"#e79945"}}/>{x.name}</span><b className="ml-4 mt-1 block text-lg text-[#152c46]">{fmt(x.value)}</b></div>)}</div></div>:<p className="py-8 text-xs text-[#62758a]">No on/off-location field was detected.</p>}
   </Panel>
  </div>
  <Panel title={teamCol?"Critical CP by team":"Critical CP by group"} subtitle={groupCol?"Critical records grouped by "+groupCol:"Group critical-point comparison"}>
   {teamScorecard.length>0?<div className="overflow-x-auto"><table className="w-full min-w-[620px] text-left text-xs"><thead><tr><th>{teamCol?"Team":groupCol||"Group"}</th><th className="text-right">Critical CP</th><th className="text-right">Completed calls</th><th className="text-right">Attainment</th></tr></thead><tbody>{teamScorecard.map(x=><tr key={x.team}><td>{x.team}</td><td className="text-right">{fmt(x.critical)}</td><td className="text-right">{completedCol?fmt(x.completed):"—"}</td><td className="text-right">{plannedCol&&completedCol?fmt(x.attainment)+"%":"—"}</td></tr>)}</tbody></table></div>:<p className="py-6 text-xs text-[#62758a]">Team data is not available.</p>}
  </Panel>)}
  
  
 </section>

)} <Panel title="Full data explorer" subtitle="All columns, searchable and paginated. Select a team, month, region or category above to cross-filter the dashboard." action={<span className="text-[10px] text-[#89958b]">Page {page+1} of {Math.max(1,Math.ceil(filtered.length/25))}</span>}><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><span className="text-xs text-[#879289]">Showing {fmt(Math.min(25,Math.max(0,filtered.length-page*25)))} of {fmt(filtered.length)} records</span><button onClick={()=>setShowAllFields(v=>!v)} className="text-xs font-semibold text-[#3568e8]">{showAllFields?"Show fewer columns":"Show all columns"}</button></div><div className="overflow-auto"><table className="w-full min-w-[750px] text-left text-xs"><thead className="bg-[#f8faf7] text-[10px] uppercase tracking-wider text-[#8b968d]"><tr>{(showAllFields?columns:columns.slice(0,8)).map(c=><th key={c} className="whitespace-nowrap px-3 py-3">{c}</th>)}</tr></thead><tbody>{table.map((r,i)=><tr key={page*25+i} className="border-t border-[#f0f2ef] hover:bg-[#fbfcfa]">{(showAllFields?columns:columns.slice(0,8)).map(c=><td key={c} className="max-w-[230px] truncate px-3 py-3 text-[#59665d]">{clean(r[c])||"—"}</td>)}</tr>)}</tbody></table></div><div className="mt-4 flex justify-end gap-2"><button disabled={page===0} onClick={()=>setPage(p=>Math.max(0,p-1))} className="rounded-lg border px-3 py-2 text-xs disabled:opacity-40">Previous</button><button disabled={(page+1)*25>=filtered.length} onClick={()=>setPage(p=>p+1)} className="rounded-lg border px-3 py-2 text-xs disabled:opacity-40">Next</button></div></Panel>
 <div className="mt-4 flex flex-wrap gap-2 text-[11px] text-[#89958b]"><span>Detected dimensions: {categorical.join(" · ")||"None"}</span><span>·</span><span>Detected measures: {numericCols.join(" · ")||"None"}</span></div></>}
 {busy&&<div className="fixed inset-x-5 bottom-5 z-50 mx-auto max-w-lg rounded-xl border bg-white p-4 shadow-xl"><div className="mb-2 flex justify-between text-xs font-semibold"><span>Analysing workbook locally…</span><span>{progress}%</span></div><div className="h-2 overflow-hidden rounded-full bg-[#edf1ec]"><div className="h-full bg-[#13a8b8]" style={{width:progress+"%"}}/></div></div>}
 {message&&<div className="mt-4 flex items-center justify-between rounded-xl border border-[#dce8d5] bg-[#f0f6eb] px-4 py-3 text-xs text-[#42613d]"><span>{message}</span><button onClick={()=>setMessage("")}><X size={14}/></button></div>}</div></main>
 );
}