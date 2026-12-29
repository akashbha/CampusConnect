import { MediaPicker } from '../components/common/MediaPicker';
import { commonsGif, imageAttachment } from '../shared/media';
import type { MessageAttachment } from '../shared/types';
import React,{useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {api} from '../api/client';
import {useAuth} from '../contexts/AuthContext';

const kinds=['Story','Achievement','Sidequest','Looking for team','Build room','Skill swap','Campus event','Circle','Demo reel','Poll','Study room','Office hours'];
type Person={id:string;name:string};
type Post={mention?:string;mentioned:boolean;shares:string[];shared:boolean;starts?:number;booked:boolean;mine:boolean;guestName?:string;id:string;owner:string;author:string;kind:string;title:string;body:string;media:string;joined:string;members:number;reaction:string;reactions:number;yes:number;no:number;verified:number};
const control='rounded-lg border border-slate-300 bg-white px-3 py-2';
export default function Campus(){
 const [attachment,setAttachment]=useState<MessageAttachment|null>(null);
 const {user}=useAuth();
 const [posts,setPosts]=useState<Post[]>([]),[filter,setFilter]=useState('All'),[kind,setKind]=useState('Story'),[error,setError]=useState(''),[busy,setBusy]=useState(false),[room,setRoom]=useState(''),[notes,setNotes]=useState<{author:string;body:string}[]>([]);
 const [people,setPeople]=useState<Person[]>([]),[blocks,setBlocks]=useState<Person[]>([]),[notice,setNotice]=useState('');
 const [reports,setReports]=useState<{post:string;title:string;reason:string}[]>([]);
 const admin=['ADMIN','COLLEGE_ADMIN'].includes(user?.role||'');
 async function refreshControls(){
 const [members,hidden]=await Promise.all([api.get('/campus/people'),api.get('/campus/blocks')]);
 if(members.success)setPeople(members.data);if(hidden.success)setBlocks(hidden.data);
 if(admin){const r=await api.get('/campus/reports');if(r.success)setReports(r.data)}
 }
 useEffect(()=>{void refreshControls()},[user?.id]);
 async function changeBlock(person:string,remove=false){
 const r=await api.post('/campus/blocks',{person,remove});
 if(!r.success){setError(r.error?.message||'Unable to change block.');return}
 setRoom('');await refreshControls();await load();setNotice(remove?'Member unblocked.':'Member blocked in Campus life.');
 }
 const [theme,setTheme]=useState('Forest');
 const [tasks,setTasks]=useState<{id:string;title:string;due:string;done:number}[]>([]);
 useEffect(()=>{api.get('/campus/preferences').then(r=>{if(r.success)setTheme(r.data.theme)})},[]);
 async function task(id:string,action:string,value:unknown=''){const r=await api.post('/campus/'+id,{action,value});if(r.success)setTasks(r.data);else setError(r.error?.message||'Task update failed.')}
 async function load(){const r=await api.get<Post[]>('/campus');if(r.success)setPosts(r.data||[]);else setError(r.error?.message||'Unable to load posts.');}
 useEffect(()=>{void load();const timer=setInterval(()=>{if(!document.hidden)void load()},60000);return()=>clearInterval(timer)},[]);
 async function publish(e:React.FormEvent<HTMLFormElement>){
 e.preventDefault();const form=e.currentTarget;const data=new FormData(form);setBusy(true);setError('');
 try{const media=attachment?.url||'';
 const r=await api.post('/campus',{kind,title:data.get('title'),body:data.get('body'),mention:data.get('mention'),starts:data.get('starts')?new Date(String(data.get('starts'))).getTime():null,media});if(!r.success)throw Error(r.error?.message);form.reset();setAttachment(null);setFilter(kind);await load();
 }catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }
 async function act(id:string,action:string,value=''){setError('');const r=await api.post('/campus/'+id,{action,value});if(!r.success){setError(r.error?.message||'Please retry.');return false}if(action==='notes'||action==='note'){setRoom(id);setNotes(r.data);await task(id,'tasks')}else await load();return true}
 return <main className="mx-auto max-w-3xl p-4 sm:p-8 space-y-5"><Link to="/dashboard">← Dashboard</Link><header className="rounded-xl p-5 text-white" style={{background:theme==='Plum'?'#563550':theme==='Ocean'?'#244c63':'#294e3c'}}><h1 className="font-serif text-4xl">Campus life</h1><p className="mt-2">{posts.filter(p=>p.joined).length} joined · {posts.filter(p=>p.kind==='Campus event').length} campus events · {posts.filter(p=>p.kind==='Story').length} active stories</p><select aria-label="Campus theme" className="mt-3 text-slate-900 bg-white rounded px-2" value={theme} onChange={async e=>{const next=e.target.value;const r=await api.post('/campus/preferences',{theme:next});if(r.success)setTheme(next)}}>{['Forest','Plum','Ocean'].map(t=><option key={t}>{t}</option>)}</select></header>
 {notice&&<p role="status">{notice}</p>}
 <details><summary>Your campus digest</summary>{posts.filter(p=>p.mentioned||p.mine||p.joined||p.owner===user?.id).map(p=><p key={p.id}>{p.mentioned?'Mentioned you':p.mine?'Appointment':p.joined?'Joined':'Your post'} · {p.title}{p.starts?' · '+new Date(p.starts).toLocaleString():''}</p>)}{!posts.some(p=>p.mentioned||p.mine||p.joined||p.owner===user?.id)&&<p>Your mentions, bookings and rooms will appear here.</p>}</details>
 <details><summary>Blocked members ({blocks.length})</summary>{blocks.map(b=><button key={b.id} className={control} onClick={()=>changeBlock(b.id,true)}>Unblock {b.name}</button>)}</details>
 {admin&&<details><summary>Review reports ({reports.length})</summary>{reports.map((r,i)=><div key={i}><p>{r.title} · {r.reason}</p>{[false,true].map(remove=><button key={String(remove)} className={control} onClick={async()=>{const result=await api.post('/campus/moderate',{post:r.post,remove});if(result.success){await refreshControls();await load()}else setError('Review failed.')}}>{remove?'Remove reported post':'Dismiss report'}</button>)}</div>)}</details>}
 {error&&<p role="alert" className="text-red-700">{error}</p>}
 <details className="rounded-xl bg-white p-4 border"><summary className="cursor-pointer font-semibold">Share with your campus</summary><form onSubmit={publish} className="grid gap-3 pt-4"><select aria-label="Post type" className={control} value={kind} onChange={e=>setKind(e.target.value)}>{kinds.filter(k=>k!=='Office hours'||user?.role!=='STUDENT').map(k=><option key={k}>{k}</option>)}</select><input name="title" aria-label="Title" placeholder={kind==='Poll'?'Ask a yes or no question':'Title'} required maxLength={100} className={control}/><textarea name="body" aria-label="Details" placeholder="Details" maxLength={1200} className={control}/>{kind==='Story'&&<label>Mention a teammate<select className={control} name="mention"><option value="">No mention</option>{people.map(person=><option key={person.id} value={person.id}>{person.name}</option>)}</select></label>}{kind==='Office hours'&&<label>Appointment start (30 minutes, on the hour or half hour)<input required type="datetime-local" name="starts" step="1800" className={control}/></label>}<MediaPicker value={attachment} onChange={setAttachment}/><button disabled={busy} className="rounded-lg bg-emerald-700 text-white py-2">{busy?'Publishing…':'Publish'}</button></form></details>
 <label className="flex items-center gap-3">Show<select className={control} value={filter} onChange={e=>setFilter(e.target.value)}>{['All','My achievements','My rooms',...kinds].map(k=><option key={k}>{k}</option>)}</select></label>
 {posts.filter(p=>filter==='All'||p.kind===filter||(filter==='My achievements'&&p.kind==='Achievement'&&p.owner===user?.id)||(filter==='My rooms'&&p.joined)).map(p=><article key={p.id} className="space-y-3 rounded-xl border bg-white p-5 break-words"><small>{p.kind} · {p.author}{p.verified?' · Verified':''}</small><h2 className="text-xl font-semibold">{p.title}</h2><p>{p.body}</p>{p.mention&&<p>Mentioned · {p.mention}</p>}{p.shares?.length>0&&<p>Reshared by {p.shares.join(', ')}</p>}{p.mentioned&&!p.shared&&<button className={control} onClick={()=>act(p.id,'share')}>Reshare story</button>}
 {p.starts&&<div><time>{new Date(p.starts).toLocaleString()}</time> · {p.guestName|| (p.booked?'Booked':'Available')} {p.owner!==user?.id&&p.starts>Date.now()&&<button className={control} disabled={p.booked&&!p.mine} onClick={()=>act(p.id,p.mine?'cancel':'book')}>{p.mine?'Cancel booking':'Book appointment'}</button>}</div>}
 {p.owner!==user?.id&&<details><summary>Post options</summary><form onSubmit={async e=>{e.preventDefault();const form=e.currentTarget;if(await act(p.id,'report',String(new FormData(form).get('reason')))){form.reset();setNotice('Report submitted for campus review.')}}}><input required maxLength={500} className={control} name="reason" aria-label="Report reason" placeholder="Reason for reporting"/><button className={control}>Report post</button></form><button className={control} onClick={()=>changeBlock(p.owner)}>Block {p.author}</button></details>}{p.media&&imageAttachment(p.media)&&<img loading="lazy" alt={p.title} src={p.media} className="max-h-80 rounded-lg"/>}
 {commonsGif(p.media)&&<a href={'https://commons.wikimedia.org/wiki/File:'+p.media.split('/').pop()} target="_blank" rel="noreferrer">Source and license</a>}
 <div className="flex flex-wrap gap-2"><select aria-label="Reaction" className={control} value={p.reaction||''} onChange={e=>act(p.id,'react',e.target.value)}><option value="">React ({p.reactions})</option>{['🔥','👏','❤️','🎉','💡'].map(x=><option key={x}>{x}</option>)}</select>
 {p.kind==='Poll'?['Yes','No'].map(x=><button key={x} className={control} onClick={()=>act(p.id,'vote',x)}>{x} · {x==='Yes'?p.yes:p.no}</button>):!['Story','Achievement','Demo reel'].includes(p.kind)&&<><button className={control} onClick={()=>act(p.id,'join',p.joined?'':'joined')}>{p.joined?'Leave':'Join'} · {p.members}</button>{(p.joined||p.owner===user?.id)&&<button className={control} onClick={()=>act(p.id,'notes')}>Open room</button>}</>}
 {p.kind==='Achievement'&&!p.verified&&p.owner!==user?.id&&user?.role!=='STUDENT'&&<button onClick={()=>act(p.id,'verify')}>Verify achievement</button>}
 {p.owner===user?.id&&<button onClick={()=>act(p.id,'delete')}>Remove</button>}</div>
 {room===p.id&&<div><h3 className="font-semibold">Room tasks</h3>{tasks.map(t=><label key={t.id} className="block"><input type="checkbox" checked={!!t.done} onChange={()=>{setTasks(current=>current.map(item=>item.id===t.id?{...item,done:1-item.done}:item));void task(p.id,'toggle',t.id)}}/> {t.title} · {t.due}</label>)}<form onSubmit={async e=>{e.preventDefault();const form=e.currentTarget;await task(p.id,'task',Object.fromEntries(new FormData(form)));form.reset()}}><input className={control} name="title" placeholder="New task" required maxLength={120}/><input className={control} aria-label="Due date" type="date" required name="due"/><button className={control}>Add task</button></form><h3 className="mt-4 font-semibold">Conversation</h3>{notes.map((n,i)=><p key={i}><strong>{n.author}</strong> {n.body}</p>)}<form onSubmit={async e=>{e.preventDefault();const f=e.currentTarget;if(await act(p.id,'note',String(new FormData(f).get('note'))))f.reset()}}><input name="note" required maxLength={1200} placeholder="Message your room" className={control}/><button className={control}>Send</button></form></div>}</article>)}
 {!posts.length&&<p>No campus posts yet. Share the first one.</p>}</main>
}
