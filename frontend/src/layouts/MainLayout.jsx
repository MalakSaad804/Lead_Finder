import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Compass, LayoutDashboard, Users, ChartNoAxesColumnIncreasing, CalendarDays, ChartPie, History, ShieldCheck, LogOut, Settings, Menu, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";

export function MainLayout({children}) {
  const {user,logout}=useAuth();
  const navigate=useNavigate();
  const location=useLocation();
  const [sidebarOpen,setSidebarOpen]=useState(false);
  const initials=String(user?.name || "Guest").split(" ").filter(Boolean).slice(0,2).map(v=>v[0].toUpperCase()).join("");
  const items=[
    {label:"Dashboard",path:"/",icon:LayoutDashboard},
    {label:"My Leads",path:"/leads",icon:Users},
    {label:"Lead Scoring",path:"/scoring",icon:ChartNoAxesColumnIncreasing},
    {label:"Follow-ups",path:"/follow-ups",icon:CalendarDays},
    {label:"Analytics",path:"/analytics",icon:ChartPie},
    {label:"Export History",path:"/history",icon:History},
    ...(user?.role==="admin"?[{label:"Administration",path:"/admin",icon:ShieldCheck}]:[])
  ];
  const title=items.find(x=>x.path===location.pathname)?.label || (location.pathname==="/settings"?"Settings":"Dashboard");
  useEffect(()=>setSidebarOpen(false),[location.pathname]);
  const signOut=()=>{logout(); navigate("/login",{replace:true});};
  return <div className="lf-shell">
    {sidebarOpen && <button type="button" className="lf-overlay" onClick={()=>setSidebarOpen(false)} aria-label="Close navigation"/>}
    <aside className={`lf-sidebar ${sidebarOpen?"lf-sidebar-open":""}`}>
      <NavLink className="lf-brand" to="/"><Compass size={35} strokeWidth={2.3}/><span>Lead Finder</span></NavLink>
      <button type="button" className="lf-mobile-close" onClick={()=>setSidebarOpen(false)} aria-label="Close menu"><X size={19}/></button>
      <nav aria-label="Main menu" className="lf-nav">{items.map(({label,path,icon:Icon})=><NavLink to={path} end={path==="/"} key={path} className={({isActive})=>`lf-nav-link ${isActive?"lf-nav-active":""}`}><Icon size={19}/>{label}</NavLink>)}</nav>
      <div className="lf-sidebar-bottom">
        {user ? <><NavLink to="/settings" className={({isActive})=>`lf-nav-link ${isActive?"lf-nav-active":""}`}><Settings size={19}/> Settings</NavLink><div className="lf-user"><NavLink to="/settings" className="lf-user-link"><span className="lf-avatar">{initials}</span><span className="lf-user-name"><strong>{user.name}</strong><small>{user.role==="admin"?"Administrator":"Member"}</small></span></NavLink><button type="button" className="lf-logout" title="Sign out" aria-label="Sign out" onClick={signOut}><LogOut size={20}/></button></div></> : <button className="lf-btn lf-primary" onClick={()=>navigate("/login")}>Sign in</button>}
      </div>
    </aside>
    <div className="lf-content">
      <header className="lf-topbar"><button className="lf-mobile-menu" type="button" aria-label="Open menu" onClick={()=>setSidebarOpen(true)}><Menu size={22}/></button><span>{title}</span></header>
      <main className="lf-main">{children ?? <Outlet/>}</main>
    </div>
  </div>;
}
export default MainLayout;
