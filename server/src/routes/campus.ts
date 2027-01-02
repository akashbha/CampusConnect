import { db } from '../db/store';
import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { sql } from '../db/sqlite';
import { authenticate, AuthenticatedRequest } from '../utils/auth';
import { imageAttachment } from '../../../src/shared/media';

const kinds = ['Story','Achievement','Sidequest','Looking for team','Build room','Skill swap','Campus event','Circle','Demo reel','Poll','Study room','Office hours'];
sql.exec(`
 CREATE TABLE IF NOT EXISTS campus_posts(id TEXT PRIMARY KEY, campus TEXT NOT NULL, owner TEXT NOT NULL, author TEXT NOT NULL, kind TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL, media TEXT NOT NULL, created INTEGER NOT NULL, expires INTEGER, verified INTEGER DEFAULT 0);
 CREATE INDEX IF NOT EXISTS campus_feed ON campus_posts(campus,created);
 CREATE TABLE IF NOT EXISTS campus_actions(post TEXT NOT NULL, person TEXT NOT NULL, action TEXT NOT NULL, value TEXT NOT NULL, PRIMARY KEY(post,person,action));
 CREATE TABLE IF NOT EXISTS campus_blocks(viewer TEXT, target TEXT, PRIMARY KEY(viewer,target));
 CREATE TABLE IF NOT EXISTS campus_reports(post TEXT, reporter TEXT, reason TEXT, campus TEXT, title TEXT, PRIMARY KEY(post,reporter));
 CREATE TABLE IF NOT EXISTS campus_mentions(post TEXT PRIMARY KEY, person TEXT);
 CREATE TABLE IF NOT EXISTS campus_slots(post TEXT PRIMARY KEY, host TEXT, starts INTEGER, guest TEXT, UNIQUE(host,starts), UNIQUE(guest,starts));
 CREATE TRIGGER IF NOT EXISTS cleanup_campus_post AFTER DELETE ON campus_posts BEGIN
 DELETE FROM campus_slots WHERE post=OLD.id;
 DELETE FROM campus_reports WHERE post=OLD.id;
 DELETE FROM campus_actions WHERE post=OLD.id;
 DELETE FROM campus_tasks WHERE post=OLD.id;
 DELETE FROM campus_note_users WHERE note IN (SELECT id FROM campus_notes WHERE post=OLD.id);
 DELETE FROM campus_notes WHERE post=OLD.id;
 DELETE FROM campus_mentions WHERE post=OLD.id;
 END;
 CREATE TABLE IF NOT EXISTS campus_note_users(note TEXT PRIMARY KEY, person TEXT);
 CREATE TABLE IF NOT EXISTS campus_tasks(id TEXT PRIMARY KEY, post TEXT NOT NULL, title TEXT NOT NULL, due TEXT NOT NULL, done INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS campus_preferences(person TEXT PRIMARY KEY, theme TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS campus_notes(id TEXT PRIMARY KEY, post TEXT NOT NULL, author TEXT NOT NULL, body TEXT NOT NULL, created INTEGER NOT NULL);
`);
export const campusRouter = Router();
campusRouter.use(authenticate);
campusRouter.use((req:AuthenticatedRequest,res,next)=>req.user?.institutionId ? next() : res.status(403).json({error:{message:'An institution is required.'}}));
function blocked(a:string,b:string){
 return !!sql.prepare('SELECT 1 FROM campus_blocks WHERE (viewer=? AND target=?) OR (viewer=? AND target=?)').get(a,b,b,a);
}
campusRouter.get('/people',(req:AuthenticatedRequest,res)=>{
 const u=req.user!;
 res.json({success:true,data:db.getUsers().filter(peer=>peer.institutionId===u.institutionId && peer.id!==u.id && !blocked(peer.id,u.id)).map(({id,name})=>({id,name}))});
});
campusRouter.get('/blocks',(req:AuthenticatedRequest,res)=>{
 res.json({success:true,data:sql.prepare('SELECT target FROM campus_blocks WHERE viewer=?').all(req.user!.id).map(row=>({id:row.target,name:db.getUserById(String(row.target))?.name||'Campus member'}))});
});
campusRouter.post('/blocks',(req:AuthenticatedRequest,res)=>{
 const u=req.user!,peer=db.getUserById(String(req.body.person));
 if(!peer||peer.id===u.id||peer.institutionId!==u.institutionId)return res.status(400).json({error:{message:'Invalid campus member.'}});
 if(req.body.remove===true)sql.prepare('DELETE FROM campus_blocks WHERE viewer=? AND target=?').run(u.id,peer.id);
 else {
 sql.prepare('INSERT OR IGNORE INTO campus_blocks VALUES(?,?)').run(u.id,peer.id);
 sql.prepare('UPDATE campus_slots SET guest=NULL WHERE (host=? AND guest=?) OR (host=? AND guest=?)').run(u.id,peer.id,peer.id,u.id);
 }
 res.json({success:true});
});
campusRouter.get('/reports',(req:AuthenticatedRequest,res)=>{
 const u=req.user!;
 if(!['ADMIN','COLLEGE_ADMIN'].includes(u.role))return res.sendStatus(403);
 res.json({success:true,data:sql.prepare('SELECT post,title,reason FROM campus_reports WHERE campus=?').all(u.institutionId!)});
});
campusRouter.post('/moderate',(req:AuthenticatedRequest,res)=>{
 const u=req.user!;
 if(!['ADMIN','COLLEGE_ADMIN'].includes(u.role))return res.sendStatus(403);
 const {post,remove}=req.body;
 if(remove===true)sql.prepare('DELETE FROM campus_posts WHERE campus=? AND id=? AND EXISTS(SELECT 1 FROM campus_reports WHERE post=? AND campus=?)').run(u.institutionId!,post,post,u.institutionId!);
 sql.prepare('DELETE FROM campus_reports WHERE campus=? AND post=?').run(u.institutionId!,post);
 res.json({success:true});
});
campusRouter.get('/',(req:AuthenticatedRequest,res)=>{
 const user=req.user!;
 const blockedSet=new Set<string>();
 for(const row of sql.prepare('SELECT viewer,target FROM campus_blocks WHERE viewer=? OR target=?').all(user.id,user.id) as any[]){
 blockedSet.add(row.viewer===user.id?String(row.target):String(row.viewer));
 }
 const userNames=new Map<string,string>();
 for(const peer of db.getUsers())userNames.set(peer.id,peer.name);
 const posts=sql.prepare(`SELECT p.*, (SELECT count(*) FROM campus_actions WHERE post=p.id AND action='join') members,
 (SELECT value FROM campus_actions WHERE post=p.id AND person=? AND action='join') joined,
 (SELECT count(*) FROM campus_actions WHERE post=p.id AND action='react') reactions,
 (SELECT value FROM campus_actions WHERE post=p.id AND person=? AND action='react') reaction,
 (SELECT count(*) FROM campus_actions WHERE post=p.id AND action='vote' AND value='Yes') yes,
 (SELECT count(*) FROM campus_actions WHERE post=p.id AND action='vote' AND value='No') no
 FROM campus_posts p WHERE campus=? AND (expires IS NULL OR expires>?) ORDER BY created DESC LIMIT 250`).all(user.id,user.id,user.institutionId!,Date.now()) as any[];
 const visible=posts.filter(p=>!blockedSet.has(String(p.owner)));
 if(!visible.length)return res.json({success:true,data:[]});
 const postIds=visible.map(p=>String(p.id));
 const placeholders=postIds.map(()=>'?').join(',');
 const mentionsByPost=new Map<string,string>();
 for(const row of sql.prepare(`SELECT post,person FROM campus_mentions WHERE post IN (${placeholders})`).all(...postIds) as any[])mentionsByPost.set(String(row.post),String(row.person));
 const slotsByPost=new Map<string,{starts:number;guest:string|null}>();
 for(const row of sql.prepare(`SELECT post,starts,guest FROM campus_slots WHERE post IN (${placeholders})`).all(...postIds) as any[])slotsByPost.set(String(row.post),{starts:Number(row.starts),guest:row.guest?String(row.guest):null});
 const sharesByPost=new Map<string,string[]>();
 for(const row of sql.prepare(`SELECT post,person FROM campus_actions WHERE action='share' AND post IN (${placeholders})`).all(...postIds) as any[]){
 const list=sharesByPost.get(String(row.post))||[];
 list.push(String(row.person));
 sharesByPost.set(String(row.post),list);
 }
 res.json({success:true,data:visible.map(p=>{
 const pid=String(p.id);
 const mentionId=mentionsByPost.get(pid);
 const slot=slotsByPost.get(pid);
 const shares=(sharesByPost.get(pid)||[]).filter(id=>!blockedSet.has(id));
 return {...p,mention:mentionId && !blockedSet.has(mentionId)?userNames.get(mentionId)||null:null,mentioned:mentionId===user.id,shares:shares.map(id=>userNames.get(id)),shared:shares.includes(user.id),starts:slot?.starts,booked:!!slot?.guest,mine:slot?.guest===user.id,guestName:p.owner===user.id && slot?.guest ? userNames.get(slot.guest)||null:null};
 })});
});
campusRouter.post('/',(req:AuthenticatedRequest,res)=>{
 const user=req.user!;
 const {kind,title,body='',media=''}=req.body;
 if(!kinds.includes(kind)||typeof title!=='string'||!title.trim()||title.length>100||typeof body!=='string'||body.length>1200||typeof media!=='string'||(media && (!/^data:image\/(png|jpeg|gif|webp);base64,[A-Za-z0-9+/=]+$/.test(media)||!imageAttachment(media)))||media.length>2000000)
 return res.status(400).json({error:{message:'Check the title, description, and media size.'}});
 if(kind==='Office hours' && user.role==='STUDENT')return res.status(403).json({error:{message:'Faculty publish office hours.'}});
 const now=Date.now();
 const id=randomUUID();
 const mention=req.body.mention && db.getUserById(String(req.body.mention));
 if(req.body.mention && (kind!=='Story'||!mention||mention.institutionId!==user.institutionId||blocked(user.id,mention.id)))return res.status(400).json({error:{message:'Choose an available campus member.'}});
 if(kind==='Office hours'){
 const starts=Number(req.body.starts);
 if(!Number.isSafeInteger(starts)||starts<=now||starts%1800000!==0)return res.status(400).json({error:{message:'Choose a future half-hour slot.'}});
 if(!sql.prepare('INSERT OR IGNORE INTO campus_slots(post,host,starts) VALUES(?,?,?)').run(id,user.id,starts).changes)return res.status(409).json({error:{message:'You already offered this slot.'}});
 }
 if(mention)sql.prepare('INSERT INTO campus_mentions VALUES(?,?)').run(id,mention.id);
 sql.prepare('INSERT INTO campus_posts VALUES(?,?,?,?,?,?,?,?,?,?,0)').run(id,user.institutionId!,user.id,user.name,kind,title.trim(),body.trim(),media,now,kind==='Story'?now+86400000:null);
 res.status(201).json({success:true,data:{id}});
});
campusRouter.get('/preferences',(req:AuthenticatedRequest,res)=>{
 const prefs=sql.prepare('SELECT theme FROM campus_preferences WHERE person=?').get(req.user!.id);
 res.json({success:true,data:prefs||{theme:'Forest'}});
});
campusRouter.post('/preferences',(req:AuthenticatedRequest,res)=>{
 if(!['Forest','Plum','Ocean'].includes(req.body.theme))return res.status(400).json({error:{message:'Unknown theme.'}});
 sql.prepare('INSERT OR REPLACE INTO campus_preferences VALUES(?,?)').run(req.user!.id,req.body.theme);
 res.json({success:true});
});
campusRouter.post('/:id',(req:AuthenticatedRequest,res)=>{
 const u=req.user!;
 const p=sql.prepare('SELECT * FROM campus_posts WHERE id=? AND campus=? AND (expires IS NULL OR expires>?)').get(req.params.id,u.institutionId!,Date.now());
 if(!p||blocked(u.id,String(p.owner)))return res.status(404).json({error:{message:'This post is unavailable.'}});
 const {action,value}=req.body;
 if(action==='report' && u.id!==p.owner && typeof value==='string' && value.trim() && value.length<=500){
 sql.prepare('INSERT OR IGNORE INTO campus_reports VALUES(?,?,?,?,?)').run(p.id,u.id,value.trim(),u.institutionId!,p.title);
 }else if(action==='share' && p.kind==='Story' && sql.prepare('SELECT 1 FROM campus_mentions WHERE post=? AND person=?').get(p.id,u.id)){
 sql.prepare("INSERT OR REPLACE INTO campus_actions VALUES(?,?,'share','1')").run(p.id,u.id);
 }else if(action==='book' && p.owner!==u.id && p.kind==='Office hours'){
 const changed=sql.prepare('UPDATE OR IGNORE campus_slots SET guest=? WHERE post=? AND starts>? AND guest IS NULL').run(u.id,p.id,Date.now()).changes;
 if(!changed)return res.status(409).json({error:{message:'This time is unavailable.'}});
 }else if(action==='cancel'){
 sql.prepare('UPDATE campus_slots SET guest=NULL WHERE post=? AND guest=?').run(p.id,u.id);
 }else if(action==='delete' && p.owner===u.id){
 sql.prepare('DELETE FROM campus_slots WHERE post=?').run(p.id);
 sql.prepare('DELETE FROM campus_posts WHERE id=?').run(req.params.id);
 }else if(action==='verify' && p.kind==='Achievement' && u.role!=='STUDENT' && p.owner!==u.id){
 sql.prepare('UPDATE campus_posts SET verified=1 WHERE id=?').run(req.params.id);
 }else if(['tasks','task','toggle'].includes(action)){
 const member=p.owner===u.id||sql.prepare("SELECT 1 FROM campus_actions WHERE post=? AND person=? AND action='join'").get(req.params.id,u.id);
 if(!member)return res.status(403).json({error:{message:'Join this room first.'}});
 if(action==='task'){
 if(typeof value?.title!=='string'||!value.title.trim()||value.title.length>120||typeof value.due!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value.due))return res.status(400).json({error:{message:'Enter a task and due date.'}});
 sql.prepare('INSERT INTO campus_tasks VALUES(?,?,?,?,0)').run(randomUUID(),req.params.id,value.title.trim(),value.due);
 }
 if(action==='toggle')sql.prepare('UPDATE campus_tasks SET done=1-done WHERE post=? AND id=?').run(req.params.id,String(value));
 return res.json({success:true,data:sql.prepare('SELECT * FROM campus_tasks WHERE post=? ORDER BY due').all(req.params.id)});
 }else if(action==='notes'||action==='note'){
 const member=p.owner===u.id||sql.prepare("SELECT 1 FROM campus_actions WHERE post=? AND person=? AND action='join'").get(req.params.id,u.id);
 if(!member)return res.status(403).json({error:{message:'Join this room first.'}});
 if(action==='note' && typeof value==='string' && value.trim() && value.length<=1200){const note=randomUUID();sql.prepare('INSERT INTO campus_note_users VALUES(?,?)').run(note,u.id);sql.prepare('INSERT INTO campus_notes VALUES(?,?,?,?,?)').run(note,req.params.id,u.name,value.trim(),Date.now());}
 return res.json({success:true,data:sql.prepare('SELECT author,body,person FROM campus_notes LEFT JOIN campus_note_users ON note=id WHERE post=? ORDER BY created').all(req.params.id).filter(row=>!blocked(u.id,String(row.person)) && (row.person || !db.getUsers().some(peer=>peer.name===row.author && blocked(u.id,peer.id))))});
 }else if((action==='react' && ['🔥','👏','❤️','🎉','💡',''].includes(value))||(action==='vote'&&p.kind==='Poll'&&['Yes','No'].includes(value))||(action==='join'&&['joined',''].includes(value))){
 if(value)sql.prepare('INSERT OR REPLACE INTO campus_actions VALUES(?,?,?,?)').run(req.params.id,u.id,action,value);
 else sql.prepare('DELETE FROM campus_actions WHERE post=? AND person=? AND action=?').run(req.params.id,u.id,action);
 }else return res.status(400).json({error:{message:'Action unavailable.'}});
 res.json({success:true});
});
