import React,{useState as state,useEffect} from 'react'
import {Layers,LayoutGrid,Users,LogOut,Download,Plus,Search,Circle,Clock3,CircleCheck,TriangleAlert,ListChecks,Trash2,X,CalendarDays,ChevronDown,Check} from 'lucide-react'
import './style.css'
const demo=false, API=''
const names=['Arjun Rao','Priya Shah','Neha Singh','Vikram Patel','Kiran Das']
const team=names.map((name,i)=>({_id:String(i),name,email:name.split(' ')[0].toLowerCase()+'@example.com',role:'member'}))
const admin={name:'Naga Raju',role:'admin'}
const date=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
const today=date(new Date())
const statuses=['todo','in-progress','done'],labels=['All tasks','To do','In progress','Done','Overdue']
const seed=['Diagnose Dell laptop overheating','Install Windows 11 on reception PC','Back up customer files','Replace damaged laptop keyboard','Configure office Wi-Fi','Check CCTV recording','Update service inventory','Test SSD performance','Clean laptop fans','Verify printer connectivity','Prepare service report','Inspect charging port'].map((title,i)=>({_id:String(i),title,assignee:team[i%5],priority:['high','medium','low'][i%3],status:statuses[[1,0,2,1,0,2,2,0,2,1,2,2][i]],due:date(new Date(Date.now()+86400000*[0,1,-1,-2,3,0,-1,5,-3,1,-1,-2][i]))}))
const match=(t,i)=>!i||(i===4?t.status!=='done'&&t.due&&t.due.slice(0,10)<today:t.status===statuses[i-1])
const logo=<strong><i><Check strokeWidth={4}/></i>TaskFlow</strong>
function Person({u}){
 return <div className="flex"><b className={'avatar a'+u?._id}>{u?.name.split(' ').map(n=>n[0]).slice(0,2)}</b><div>{u?.name||'Unassigned'}<small>{u?.role==='admin'?'Admin':''}</small></div></div>
}
export default function App(){
 const [user,U]=state(()=>demo?admin:JSON.parse(localStorage.tf_user||'null')),[tasks,T]=state(()=>demo?JSON.parse(localStorage.tf_sample||'null')||seed:[]),[users,M]=state(demo?team:[]),[members,B]=state(false),[filter,F]=state(0),[query,Q]=state(''),[modal,D]=state(false),[error,E]=state(''),[busy,W]=state(false)
 const [setup,S]=state(false)
 useEffect(()=>{fetch('/api/setup').then(r=>r.json()).then(d=>S(d.needed)).catch(()=>E('Server unavailable'))},[])
 const boss=user?.role==='admin'
 function logout(){if(user)fetch('/api/logout',{method:'POST',headers:{Authorization:'Bearer '+localStorage.tf_token}}).catch(()=>{});['tf_user','tf_token'].forEach(k=>localStorage.removeItem(k));U(null);B(false);Q('');F(0);D(false);E('');if(!demo){T([]);M([])}}
 async function api(path,method='GET',body){
 const r=await fetch(API+'/api/'+path,{method,headers:{'Content-Type':'application/json',...(path==='login'?{}:{Authorization:'Bearer '+localStorage.tf_token})},body:JSON.stringify(body)})
 if(!r.ok){if(r.status===401&&path!=='login')logout();throw Error((await r.json().catch(()=>({}))).error||'Request failed')}
 return path==='export'?r.blob():r.status===204?null:r.json()
 }
 async function run(fn){W(true);E('');try{await fn()}catch(e){E(e.message)}finally{W(false)}}
 useEffect(()=>{if(user&&!demo)run(async()=>{T(await api('tasks'));if(boss)M((await api('users')).filter(u=>u.role==='member'))})},[user])
 function login(e){e.preventDefault();const f=Object.fromEntries(new FormData(e.target));run(async()=>{if(demo)return U(admin);const d=await api(setup?'setup':'login','POST',f);S(false);localStorage.tf_user=JSON.stringify(d.user);localStorage.tf_token=d.token;U(d.user)})}
 function mutate(method,id,data){run(async()=>{
 if(demo){
 const next=method==='POST'?[{...data,_id:crypto.randomUUID(),status:'todo',assignee:users.find(u=>u._id===data.assignee)},...tasks]:method==='DELETE'?tasks.filter(t=>t._id!==id):tasks.map(t=>t._id===id?{...t,...data}:t)
 localStorage.tf_sample=JSON.stringify(next);T(next)
 }else{await api('tasks'+(id?'/'+id:''),method,data);T(await api('tasks'))}
 if(method==='POST'){D(false);F(0);Q('');B(false)}
 })}
 function download(){run(async()=>{
 const blob=demo?new Blob(['Task,Member,Priority,Due,Status\n'+tasks.map(t=>[t.title,t.assignee.name,t.priority,t.due,t.status].map(v=>'"'+String(v||'').replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\n')],{type:'text/csv'}):await api('export')
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='TaskFlow.'+('csv');a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 })}
 const alert=error&&<p role="alert">{error}</p>
 if(!user)return <main className="center"><form onSubmit={login}>{logo}<h2>{setup?'Create your admin account':'Welcome back'}</h2>{alert}{setup&&<label>Name<input required name="name"/></label>}{!demo&&<><label>Email<input name="email" type="email" required/></label><label>Password<input name="password" type="password" required/></label></>}<button disabled={busy} className="primary">{setup?'Create admin':'Sign in'}</button></form></main>
 const counts=labels.map((_,i)=>tasks.filter(t=>match(t,i)).length)
 const shown=tasks.filter(t=>match(t,filter)&&(t.title+' '+(t.assignee?.name||'')).toLowerCase().includes(query.trim().toLowerCase()))
 const pct=Math.round(counts[3]*100/(tasks.length||1))
 return <><header><nav>{logo}<section>{[LayoutGrid,Users].map((Icon,i)=>(!i||boss)&&<button key={i} className={members===!!i?'active':''} onClick={()=>B(!!i)}><Icon/>{i?'Members':'Dashboard'}</button>)}</section><aside><Person u={user}/><button title="Log out" disabled={busy} onClick={logout}><LogOut/></button></aside></nav></header>
 <main><article><div><h1>{members?'Team members':boss?'Team overview':'My tasks'}</h1><small>{new Date().toLocaleDateString('en-US',{dateStyle:'full'})}{demo?'  ·  Demo workspace':''}</small></div>
 {boss&&<section><button onClick={download}><Download/>Export {'CSV'}</button><button className="primary" onClick={()=>D(true)}><Plus/>New task</button></section>}</article>
 {!modal&&alert}
 {!members&&<><div className="stats">{[ListChecks,Circle,Clock3,CircleCheck,TriangleAlert].map((Icon,i)=><button key={i} className={'card c'+i+(filter===i?' selected':'')} onClick={()=>F(i)}><i><Icon/></i>{labels[i]}<em>{counts[i]}</em></button>)}</div>
 <div className="progress">Overall progress<div><div style={{width:pct+'%'}}/></div><b>{pct}% complete</b></div></>}
 <div className="panel"><article><h2>{members?'Members':filter?labels[filter]:'Task list'} <sup>{members?users.length:shown.length}</sup></h2>
 {!members&&<section><div className="search"><Search/><input type="search" placeholder="Search tasks or members" value={query} onChange={e=>Q(e.target.value)}/></div><div className="select"><select aria-label="Filter status" value={filter} onChange={e=>F(+e.target.value)}>{labels.map((l,i)=><option value={i} key={l}>{i?l:'All statuses'}</option>)}</select><ChevronDown/></div></section>}</article>
 {members&&<form style={{width:'100%'}} onSubmit={e=>{e.preventDefault();const el=e.currentTarget,f=Object.fromEntries(new FormData(el));run(async()=>{await api('users','POST',f);el.reset();M((await api('users')).filter(u=>u.role==='member'))})}}>
 <label>Member name<input name="name" required/></label><label>Email<input name="email" type="email" required/></label><label>Password (10+ characters)<input name="password" type="password" minLength={10} required/></label><button className="primary" disabled={busy}>Add member</button></form>}
 {members?<div className="overflow"><table><thead><tr>{['Member','Email','Tasks','Done','Progress'].map(l=><th key={l}>{l}</th>)}</tr></thead><tbody>{users.map(u=>{const mine=tasks.filter(t=>t.assignee?._id===u._id),done=mine.filter(t=>match(t,3)).length;return <tr key={u._id}><td><Person u={u}/></td><td>{u.email}</td><td>{mine.length}</td><td>{done}</td><td>{Math.round(done*100/(mine.length||1))}%</td></tr>})}</tbody></table></div>:
 <table className="tasks"><thead><tr><th>Task name</th>{boss&&<th>Assigned to</th>}<th>Priority</th><th>Due date</th><th>Status</th>{boss&&<th/>}</tr></thead><tbody>
 {shown.map(t=><tr key={t._id}><td><div className="flex"><button aria-label="Toggle completion" disabled={busy} className={match(t,3)?'checked':'box'} onClick={()=>mutate('PATCH',t._id,{status:match(t,3)?'todo':'done'})}>{match(t,3)&&<Check/>}</button><div>{t.title}<small>{t.description}</small></div></div></td>{boss&&<td><Person u={t.assignee}/></td>}<td><span className={t.priority}>{t.priority}</span></td>
 <td className={match(t,4)?'late':''}><div className="flex"><CalendarDays/>{!t.due?'—':t.due.startsWith(today)?'Today':new Date(t.due.slice(0,10)+'T12:00').toLocaleDateString('en-US',{month:'short',day:'numeric',...(t.due.slice(0,4)!==today.slice(0,4)?{year:'numeric'}:{})})}</div></td>
 <td><div className={'select badge '+t.status}><select disabled={busy} aria-label={'Status of '+t.title} value={t.status} onChange={e=>mutate('PATCH',t._id,{status:e.target.value})}>{statuses.map((s,i)=><option key={s} value={s}>{labels[i+1]}</option>)}</select><ChevronDown/></div></td>
 {boss&&<td><button disabled={busy} title="Delete task" onClick={()=>confirm('Delete this task?')&&mutate('DELETE',t._id)}><Trash2/></button></td>}</tr>)}
 </tbody></table>}
 {!(members?users:shown).length&&<p>{busy?'Loading…':members?'No members yet':'No matching tasks'}</p>}</div></main>
 {modal&&<dialog ref={el=>el&&!el.open&&el.showModal()} onCancel={()=>D(false)}><form onSubmit={e=>{e.preventDefault();const data=Object.fromEntries(new FormData(e.target));if(!data.due)delete data.due;mutate('POST',null,data)}}><article><h2>New task</h2><button type="button" onClick={()=>D(false)}><X/></button></article>{alert}
 <label>Task title<input name="title" required pattern=".*\S.*" autoFocus/></label><label>Assign to<select name="assignee" required><option value="">Choose a member</option>{users.map(u=><option key={u._id} value={u._id}>{u.name}</option>)}</select></label><label>Priority<select name="priority" defaultValue="medium"><option>low</option><option>medium</option><option>high</option></select></label><label>Due date<input type="date" name="due"/></label><label>Description<textarea name="description"/></label><button disabled={busy} className="primary">Assign task</button></form></dialog>}</>
}
