import { useMemo, useState } from "react";
import { Bell, Check, ChevronDown, ChevronRight, Search, X } from "lucide-react";
import { EditorAccessRequestStatus, InvitationStatus, Notification, View } from "../types";

type Props = { isSubmitting:boolean; notifications:Notification[]; onMarkRead:(notification:Notification)=>void; onRespondInvitation:(notification:Notification,decision:InvitationStatus)=>void; onReviewEditorRequest:(notification:Notification,decision:EditorAccessRequestStatus)=>void; onSetActiveView:(view:View)=>void };
type RequestTab = "pending" | "approved" | "rejected" | "all";

export function Notifications({ isSubmitting, notifications, onReviewEditorRequest, onSetActiveView }: Props) {
  const [tab,setTab]=useState<RequestTab>("pending");
  const [sort,setSort]=useState<"newest"|"oldest">("newest");
  const [selected,setSelected]=useState<Notification|null>(null);
  const requests=useMemo(()=>notifications.filter(item=>item.type==="editor_access_request"&&item.editor_request_id),[notifications]);
  const visible=useMemo(()=>{const list=tab==="all"?requests:requests.filter(item=>item.request_status===tab);return [...list].sort((a,b)=>(new Date(b.created_at).getTime()-new Date(a.created_at).getTime())*(sort==="newest"?1:-1));},[requests,sort,tab]);
  const pendingCount=requests.filter(item=>item.request_status==="pending").length;
  const relativeTime=(value:string)=>{const seconds=Math.max(0,(Date.now()-new Date(value).getTime())/1000);if(seconds<60)return"just now";if(seconds<3600)return`${Math.floor(seconds/60)}m ago`;if(seconds<86400)return`${Math.floor(seconds/3600)}h ago`;return`${Math.floor(seconds/86400)}d ago`;};
  const act=(item:Notification,decision:EditorAccessRequestStatus)=>{onReviewEditorRequest(item,decision);setSelected(null);};
  const joined=(item:Notification)=>item.requester_joined_at?`Member since ${new Intl.DateTimeFormat(undefined,{month:"short",year:"numeric"}).format(new Date(item.requester_joined_at))}`:"";

  return <div className="notifications-page">
    <header className="dashboard-topbar"><div className="dashboard-search"><Search size={18}/><input type="search" placeholder="Search worlds, users..." aria-label="Search worlds and users"/></div><div className="dashboard-user"><button className="dashboard-bell" type="button" aria-label="Notifications"><Bell size={19}/></button><div className="dashboard-account"><button className="dashboard-avatar" type="button" aria-label="Open user profile" onClick={()=>onSetActiveView("profile")}>C</button><strong>Creator</strong><ChevronRight size={15} className="dashboard-user-arrow" aria-hidden="true"/></div></div></header>
    <div className="notifications-content"><main className="notifications-main">
      <div className="notifications-heading"><h1>Notifications</h1><p>Manage requests from users who want to join and edit your worlds.</p></div>
      <nav className="request-tabs-hi-fi">{([['pending','Pending'],['approved','Approved'],['rejected','Declined'],['all','All Requests']] as [RequestTab,string][]).map(([id,label])=><button key={id} type="button" className={tab===id?"active":""} onClick={()=>setTab(id)}>{label}{id==="pending"&&<span>{pendingCount}</span>}</button>)}</nav>
      <label className="request-sort">Sort:<select value={sort} onChange={event=>setSort(event.target.value as "newest"|"oldest")}><option value="newest">Newest</option><option value="oldest">Oldest</option></select><ChevronDown size={14}/></label>
      <section className="request-list-hi-fi">{visible.map(item=><article key={item.id} className={selected?.id===item.id?"selected":""} onClick={()=>setSelected(item)}>
        <div className="requester-avatar">{item.requester_name?.charAt(0).toUpperCase()||"?"}</div><div className="requester-info"><h2>{item.requester_name||"Unknown user"}</h2><p>{item.requester_email}</p><small>{joined(item)}</small></div>
        <div className="request-summary"><p>Requested to join and edit</p><strong>{item.world_name||"World"}</strong><small>Message:</small><span>{item.request_message||"No message provided."}</span></div><div className="request-date"><strong>{relativeTime(item.created_at)}</strong><span>{new Intl.DateTimeFormat(undefined,{dateStyle:"medium"}).format(new Date(item.created_at))}</span></div>
        {item.request_status==="pending"?<div className="request-actions"><button type="button" disabled={isSubmitting} onClick={event=>{event.stopPropagation();act(item,"approved");}}><Check size={16}/>Accept</button><button type="button" className="decline" disabled={isSubmitting} onClick={event=>{event.stopPropagation();act(item,"rejected");}}><X size={16}/>Decline</button></div>:<span className={`request-status ${item.request_status}`}>{item.request_status==="approved"?"Approved":"Declined"}</span>}
      </article>)}{!visible.length&&<div className="requests-empty"><Bell size={28}/><h2>No {tab==="all"?"editor requests":tab+" requests"}</h2><p>Database requests matching this filter will appear here.</p></div>}</section>
    </main>{selected&&<aside className="request-details"><header><h2>Request Details</h2><button type="button" onClick={()=>setSelected(null)} aria-label="Close request details"><X size={19}/></button></header><div className="request-details-person"><div className="requester-avatar">{selected.requester_name?.charAt(0).toUpperCase()||"?"}</div><div><h3>{selected.requester_name}</h3><p>{selected.requester_email}</p><small>{joined(selected)}</small></div></div><section><p>Requested to join and edit</p><strong>{selected.world_name}</strong><dl><div><dt>Requested</dt><dd>{new Intl.DateTimeFormat(undefined,{dateStyle:"long"}).format(new Date(selected.created_at))}</dd></div></dl></section><section><h3>Message:</h3><p className="request-message-box">{selected.request_message||"No message provided."}</p></section><section><h3>About {selected.requester_name}</h3><p>Created {selected.requester_world_count??0} worlds</p><p>Contributes to {selected.requester_collaboration_count??0} worlds</p></section>{selected.request_status==="pending"&&<div className="request-details-actions"><button type="button" disabled={isSubmitting} onClick={()=>act(selected,"approved")}><Check size={16}/>Accept</button><button type="button" className="decline" disabled={isSubmitting} onClick={()=>act(selected,"rejected")}><X size={16}/>Decline</button></div>}</aside>}</div>
  </div>;
}
