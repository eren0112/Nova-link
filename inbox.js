const {createHash}=require('node:crypto')
const {WebSocketServer}=require('ws')
const Redis=require('ioredis')
module.exports=app=>{
 const db=new Redis(process.env.INBOX_URL,{maxRetriesPerRequest:1,enableOfflineQueue:false})
 require('./accounts')(app,db)
 db.on('error',()=>console.warn('Inbox unavailable'))
 db.on('ready',()=>console.log('Inbox ready'))
 const online=new Map(), hub=new WebSocketServer({noServer:true,maxPayload:48000})
 app.get('/',(req,res)=>res.set({'Cache-Control':'no-store','X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self' wss://novalink-realtime-relay.onrender.com; media-src 'self' blob:; base-uri 'none'; form-action 'none'"}).sendFile(__dirname+'/index.html'))
 app.get('/v2/health',(_,res)=>res.status(db.status==='ready'?200:503).json({inbox:db.status}))
 app.get('/NovaLink.apk',(_,res)=>res.type('application/vnd.android.package-archive').send(Buffer.from(require('./android.json').apk,'base64')))
 const push=(ws,x)=>{if(ws?.readyState===1&&ws.bufferedAmount<2000000)ws.send(JSON.stringify(x))}
 const key=id=>'mail:'+id
 function attach(ws){
  let me,name,count=0,t=Date.now(),chain=Promise.resolve()
  const timeout=setTimeout(()=>ws.close(),15000)
  ws.on('error',()=>ws.terminate())
  ws.on('close',()=>{clearTimeout(timeout);if(online.get(me)===ws)online.delete(me)})
  async function handle(m){
   if(ws.readyState!==1)return
   if(Date.now()-t>10000){count=0;t=Date.now()}
   if(++count>240)return ws.close()
   const {type,to,id,body}=m
   if(!me){
    if(type!=='hello'||!(/^[a-f0-9]{64}$/.test(m.secret))||typeof m.name!=='string'||!m.name.trim())return ws.close()
    me=createHash('sha256').update(m.secret).digest('hex').slice(0,16)
    name=m.name.trim().slice(0,24)
    await db.set('u:'+me,name,'EX',2592000)
    if(ws.readyState!==1)return
    online.get(me)?.close(4001);online.set(me,ws);clearTimeout(timeout)
    push(ws,{type:'ready',me})
    for(const item of await db.lrange(key(me),0,199))push(ws,JSON.parse(item))
    return
   }
   if(online.get(me)!==ws)return
   if(type==='ping')return push(ws,{type:'pong'})
   if(!/^[a-f0-9]{16}$/.test(to)||me===to||!(/^[a-f0-9]{32}$/.test(id)))return
   const packet={type,from:me,name,id,time:Date.now()}
   const fail=error=>push(ws,{type:'error',error,id})
   if(type==='text'){
    if(typeof body!=='string'||!body.trim()||body.length>2000)return fail('Check message length')
    if(!await db.exists('u:'+to))return fail('Unknown ID. Ask them to reconnect.')
    packet.body=body
    if(await db.llen(key(to))>=200)return fail('Inbox full. Try later.')
    await db.rpush(key(to),JSON.stringify(packet));await db.expire(key(to),604800)
    push(ws,{type:'sent',id});push(online.get(to),packet)
   }else if(type==='delivered'){
    for(const row of await db.lrange(key(me),0,199)){
     const x=JSON.parse(row)
     if(x.from===to&&x.id===id)await db.lrem(key(me),1,row)
    }
    push(online.get(to),packet)
   }else if(['offer','answer','ice','end','busy'].includes(type)){
    if(!online.has(to))return type==='offer'&&fail('Offline · try when they are online')
    push(online.get(to),{...packet,body})
   }
  }
  ws.on('message',raw=>{chain=chain.then(()=>handle(JSON.parse(raw))).catch(()=>ws.close(1011))})
 }
 return (req,socket,head)=>{
  if(req.headers.origin!=='https://novalink-realtime-relay.onrender.com')return socket.destroy()
  hub.handleUpgrade(req,socket,head,attach)
 }
}

