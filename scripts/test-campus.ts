import assert from 'node:assert/strict';
import express from 'express';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
process.env.CAMPUS_CONNECT_DATABASE=path.join(mkdtempSync(path.join(tmpdir(),'campus-life-')),'test.sqlite');
const {db}=await import('../server/src/db/store');
const {sql}=await import('../server/src/db/sqlite');
const {generateTokens}=await import('../server/src/utils/auth');
const {campusRouter}=await import('../server/src/routes/campus');
const app=express();app.use(express.json());app.use('/campus',campusRouter);
const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
const users=db.getUsers().filter(u=>u.role==='STUDENT'&&u.status==='ACTIVE');
const owner=users[0],peer=users.find(u=>u.id!==owner.id&&u.institutionId===owner.institutionId)!;
const outsider=db.createUser({
 ...peer,
 id:'usr_foreign_campus_test',
 email:'outsider@foreign.edu',
 institutionId:'inst_foreign_test',
 usn:'1FR24CS001',
 studentId:'1FR24CS001',
});
async function call(user:typeof owner,route:string,body?:object){
 const res=await fetch('http://127.0.0.1:'+(server.address() as any).port+'/campus'+route,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+generateTokens(user.id).accessToken,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});return {status:res.status,...await res.json()};
}
try{
 const create=async(kind:string)=>(await call(owner,'/',{kind,title:'Test '+kind})).data.id;
 const room='/'+await create('Build room');
 assert.equal((await call(peer,room,{action:'notes'})).status,403);
 assert.equal((await call(peer,room,{action:'join',value:'joined'})).status,200);
 assert.equal((await call(peer,room,{action:'note',value:'Hello'})).data[0].body,'Hello');
 assert.equal((await call(outsider,room,{action:'join',value:'joined'})).status,404);
 const poll='/'+await create('Poll');await call(peer,poll,{action:'vote',value:'Yes'});await call(peer,poll,{action:'vote',value:'No'});
 const post=(await call(peer,'/')).data.find((p:any)=>'/'+p.id===poll);assert.equal(post.no,1);assert.equal(post.yes,0);
 const story=await create('Story');sql.prepare('UPDATE campus_posts SET expires=0 WHERE id=?').run(story);
 assert.ok(!(await call(peer,'/')).data.some((p:any)=>p.id===story));
 console.log('Passed room membership, messages, campus isolation, poll vote changes and story expiry.');
}finally{server.close();sql.close()}
