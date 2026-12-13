import {MongoClient} from 'mongodb'
import {createServer} from 'node:http'
import {randomBytes,scryptSync,timingSafeEqual} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const attempts=new Map()
setInterval(()=>{attempts.clear();for(const [key,u] of sessions)if(u.expires<Date.now())sessions.delete(key)},60000).unref()
const remote=process.env.RENDER==='true'
const port=remote?Number(process.env.PORT||10000):5000
let users,work
try{
 const client=new MongoClient(process.env.MONGODB_URI||'mongodb://127.0.0.1:27017',{serverSelectionTimeoutMS:7000})
 await client.connect()
 const db=client.db('taskflow')
 users=db.collection('users')
 work=db.collection('tasks')
 await users.createIndex({email:1},{unique:true})
 await work.createIndex({assignee:1})
 if(remote&&!await users.findOne({role:'admin'}))throw Error('setup')
}catch(e){
 console.error(e.message==='setup'?'Create the admin locally on this database before deploying.':'Unable to open MongoDB. Start MongoDB locally or check MONGODB_URI, database permissions and Atlas network access.')
 process.exit(1)
}
const first=async()=>!await users.findOne({role:'admin'})
const sessions=new Map()
const check=(value,message='Invalid input',code=400)=>{if(!value)throw {code,message}}
const random=()=>randomBytes(32).toString('hex')
async function tasks(u){
 const list=await work.find(u.role==='admin'?{}:{assignee:u.id}).sort({createdAt:-1}).toArray()
 const people=await users.find({_id:{$in:[...new Set(list.map(t=>t.assignee))]}},{projection:{name:1}}).toArray()
 const names=new Map(people.map(p=>[p._id,p]))
 return list.map(t=>({...t,assignee:names.get(t.assignee)||null}))
}
createServer(async(req,res)=>{
 const send=(value,code=200,type='application/json')=>{
 res.writeHead(code,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'"})
 res.end(type==='application/json'?JSON.stringify(value):value)}
 try{
 const path=req.url.split('?')[0],route=req.method+' '+path
 if(!remote)check(['127.0.0.1:5000','localhost:5000'].includes(req.headers.host),'Invalid host',403)
 if(req.headers.origin)check(req.headers.origin===(remote?'https://':'http://')+req.headers.host,'Invalid origin',403)
 if(path==='/health')return send({ok:true})
 if(path==='/'||/^\/assets\/[\w-]+\.(js|css)$/.test(path))return send(readFileSync('dist'+(path==='/'?'/index.html':path)),200,path==='/'?'text/html; charset=utf-8':path.endsWith('.js')?'text/javascript':'text/css')
 if(route==='GET /api/setup')return send({needed:!remote&&await first()})
 let raw=''
 req.setEncoding('utf8')
 for await(const chunk of req){raw+=chunk;check(raw.length<16000)}
 const b=JSON.parse(raw||'{}')
 const text=(v,n=120)=>{check(typeof v==='string'&&v.trim()&&v.length<=n);return v.trim()}
 const email=()=>text(b.email,254).toLowerCase()
 async function create(role){
 const e=email(),salt=random()
 check(/^\S+@\S+\.\S+$/.test(e),'Enter a valid email')
 check(typeof b.password==='string'&&b.password.length>=10&&b.password.length<=256,'Use 10–256 characters for the password')
 check(role!=='admin'||b.password.length>=16,'Use at least 16 characters')
 try{
 await users.insertOne({_id:role==='admin'?'admin':random(),name:text(b.name),email:e,role,salt,hash:scryptSync(b.password,salt,64).toString('hex')})
 }catch(err){if(err.code===11000)check(false,'Account already exists',409);throw err}
 }
 if(route==='POST /api/setup'){
 check(!remote&&await first(),'Admin already exists',403)
 check(typeof b.password==='string'&&b.password.length>=16,'Use at least 16 characters for your admin password')
 await create('admin')
 }
 if(route==='POST /api/login'||route==='POST /api/setup'){
 const key=email()
 check((attempts.get(key)||0)<10,'Try again in one minute',429)
 attempts.set(key,(attempts.get(key)||0)+1)
 const row=await users.findOne({email:key})
 check(row&&typeof b.password==='string'&&timingSafeEqual(Buffer.from(row.hash,'hex'),scryptSync(b.password,row.salt,64)),'Incorrect email or password',401)
 const {_id:id,name,email:e,role}=row,token=random()
 sessions.set(token,{id,role,expires:Date.now()+43200000})
 return send({token,user:{_id:id,name,email:e,role}})
 }
 const token=req.headers.authorization?.split(' ')[1],u=sessions.get(token)
 check(u?.expires>Date.now(),'Please sign in again',401)
 if(route==='POST /api/logout'){sessions.delete(token);return send({})}
 if(route==='GET /api/tasks')return send(await tasks(u))
 const id=path.match(/^\/api\/tasks\/([a-f0-9]{64})$/)?.[1]
 if(id&&req.method==='PATCH'){
 check(['todo','in-progress','done'].includes(b.status))
 const result=await work.updateOne(u.role==='admin'?{_id:id}:{_id:id,assignee:u.id},{$set:{status:b.status}})
 check(result.matchedCount,'Task unavailable',403)
 return send({})
 }
 check(u.role==='admin','Admin access required',403)
 if(route==='GET /api/users')return send(await users.find({},{projection:{name:1,email:1,role:1}}).toArray())
 if(route==='POST /api/users'){await create('member');return send({})}
 if(route==='POST /api/tasks'){
 const assignee=text(b.assignee);check(await users.findOne({_id:assignee,role:'member'}),'Choose a member')
 check(['low','medium','high'].includes(b.priority))
 check(!b.due||/^\d{4}-\d\d-\d\d$/.test(b.due))
 await work.insertOne({_id:random(),title:text(b.title,300),description:String(b.description||'').slice(0,5000),assignee,priority:b.priority,due:b.due?text(b.due,10):null,status:'todo',createdAt:new Date()})
 return send({})
 }
 if(id&&req.method==='DELETE'){await work.deleteOne({_id:id});return send({})}
 if(route==='GET /api/export')return send('\uFEFFTask,Member,Priority,Due,Status\r\n'+(await tasks(u)).map(t=>[t.title,t.assignee.name,t.priority,t.due,t.status].map(v=>'"'+String(v||'').replace(/^\s*[=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n'),200,'text/csv; charset=utf-8')
 send({error:'Not found'},404)
 }catch(e){const status=[400,401,403,409,429].includes(e.code)?e.code:400;send({error:e instanceof Error?'Unable to process request':e.message},status)}
}).listen(port,remote?'0.0.0.0':'127.0.0.1',()=>console.log(remote?'TaskFlow ready':'Open http://127.0.0.1:5000'))