import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import backendApi from "../api/backendApi";
import { getBusinessFields } from "../Components/DashboardResults";

const titleMap={scoring:"Lead Scoring",analytics:"Analytics",followups:"Follow-ups",settings:"Settings"};
const dateToday=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");};
export default function WorkspaceTools({mode}) {
  const {user,logout}=useAuth();
  const navigate=useNavigate();
  const [leads,setLeads]=useState([]);
  const [loading,setLoading]=useState(mode!=="settings");
  const [error,setError]=useState("");
  const [leadId,setLeadId]=useState("");
  const [date,setDate]=useState("");
  const [note,setNote]=useState("");
  const key="leadFinderFollowUps:"+String(user?._id || user?.id || user?.email || "");
  const [tasks,setTasks]=useState([]);
  useEffect(()=>{
    try { const saved=JSON.parse(localStorage.getItem(key)||"[]"); setTasks(Array.isArray(saved)?saved:[]); }
    catch {setTasks([]);}
  },[key]);
  const saveTasks=next=>{
    try {localStorage.setItem(key,JSON.stringify(next));setTasks(next);setError("");}
    catch {setError("Unable to save follow-up on this device.");}
  };
  const refresh=async(signal)=>{
    if(mode==="settings") return;
    setLoading(true);setError("");
    try {
      const r=await backendApi.get("/leads",{signal});
      if(!signal?.aborted) setLeads(Array.isArray(r.data?.leads)?r.data.leads:[]);
    } catch(e) {if(!signal?.aborted)setError(e.response?.data?.message||"Unable to load saved leads.");}
    finally {if(!signal?.aborted)setLoading(false);}
  };
  useEffect(()=>{const c=new AbortController();refresh(c.signal);return()=>c.abort();},[mode,user?._id,user?.email]);
  const label=l=>l?.source==="Google Places"?"Saved Google Places Business":l?.name||"Saved business";
  const sorted=[...leads].sort((a,b)=>(b.leadScore??-1)-(a.leadScore??-1));
  const counts=leads.reduce((out,l)=>{const k=l.country||"Unknown";out[k]=(out[k]||0)+1;return out;},{});
  const createTask=e=>{
    e.preventDefault();
    if(!leadId||!date||!note.trim())return;
    saveTasks([...tasks,{id:crypto.randomUUID(),leadId,date,note:note.trim(),done:false}]);setNote("");setDate("");setLeadId("");
  };
  return <div className="lf-dashboard">
    <div className="lf-welcome"><h1>{titleMap[mode]}</h1>{mode!=="settings"&&<button className="lf-btn lf-outline" onClick={()=>refresh()} disabled={loading}>Refresh</button>}</div>
    {error&&<p className="lf-error" role="alert">{error}</p>}
    {loading&&mode!=="settings"?<div className="lf-panel lf-empty">Loading saved businesses…</div>:null}
    {!loading&&!error&&mode==="scoring"&&<section className="lf-panel"><div className="lf-section-head"><h2>Saved lead scores</h2><Link className="lf-btn lf-outline" to="/leads">Manage leads</Link></div><p className="lf-muted">Scores and categories come from your saved leads. Unscored businesses are not assigned invented scores.</p><div className="lf-score-list">{sorted.length?sorted.map(l=><div className="lf-score-row" key={l._id}><div><strong>{label(l)}</strong><small>{[l.city,l.country,l.niche].filter(Boolean).join(" · ")}</small></div><div><span className="lf-chip">{l.leadCategory||l.status||"Unscored"}</span></div><strong>{l.leadScore==null?"—":l.leadScore+"/100"}</strong></div>):<div className="lf-empty">Save businesses to view scores.</div>}</div></section>}
    {!loading&&!error&&mode==="analytics"&&<><div className="lf-metrics">{[["Saved leads",leads.length],["Hot leads",leads.filter(l=>l.status==="Hot Lead").length],["Published WhatsApp",leads.filter(l=>getBusinessFields(l).whatsappNumbers.length).length],["Qualified",leads.filter(l=>l.status==="Qualified").length]].map(([k,v])=><div className="lf-metric" key={k}><div><p>{k}</p><strong>{v}</strong></div></div>)}</div><section className="lf-panel"><h2>Leads by country</h2>{Object.entries(counts).sort((a,b)=>b[1]-a[1]).map(([k,v])=><div className="lf-analytics-row" key={k}><span>{k}</span><div className="lf-progress"><i style={{width:`${v/Math.max(1,leads.length)*100}%`}}/></div><strong>{v}</strong></div>)}{!leads.length&&<p className="lf-muted">No saved leads yet.</p>}</section></>}
    {mode==="followups"&&<section className="lf-panel"><h2>Schedule a follow-up</h2><p className="lf-muted">Reminders are saved in this browser for this account. They do not send notifications or sync across devices.</p><form className="lf-followup-form" onSubmit={createTask}><label>Business<select className="app-input" required value={leadId} onChange={e=>setLeadId(e.target.value)}><option value="">Choose saved lead</option>{leads.map(l=><option key={l._id} value={l._id}>{label(l)}</option>)}</select></label><label>Date<input className="app-input" type="date" value={date} required onChange={e=>setDate(e.target.value)}/></label><label>Note<input className="app-input" value={note} required maxLength={250} onChange={e=>setNote(e.target.value)} placeholder="Call or follow up"/></label><button className="lf-btn lf-primary" disabled={!leads.length}>Add follow-up</button></form><div className="lf-score-list">{tasks.length?tasks.slice().sort((a,b)=>a.date.localeCompare(b.date)).map(t=><div className="lf-score-row" key={t.id}><div><strong>{label(leads.find(l=>l._id===t.leadId))}</strong><small>{t.note}</small><small>{t.date}{!t.done&&t.date<dateToday()?" · Overdue":""}</small></div><button className="lf-btn lf-outline" onClick={()=>saveTasks(tasks.map(v=>v.id===t.id?{...v,done:!v.done}:v))}>{t.done?"Reopen":"Complete"}</button><button className="lf-btn lf-quiet" onClick={()=>saveTasks(tasks.filter(v=>v.id!==t.id))}>Remove</button></div>):<div className="lf-empty">No follow-ups scheduled.</div>}</div></section>}
    {mode==="settings"&&<section className="lf-panel lf-profile"><h2>My account</h2><dl><dt>Name</dt><dd>{user?.name||"—"}</dd><dt>Email</dt><dd>{user?.email||"—"}</dd><dt>Role</dt><dd>{user?.role==="admin"?"Administrator":"Member"}</dd></dl><button className="lf-btn lf-outline" type="button" onClick={()=>{logout();navigate("/login",{replace:true});}}>Sign out</button></section>}
  </div>;
}
