'use strict'
const crypto=require('node:crypto')
const derive=require('node:util').promisify(crypto.scrypt)
const hash=s=>crypto.createHash('sha256').update(s).digest('hex')
const lifetime=30*86400
module.exports=function(app,db){
 const express=require('express')
 const router=express.Router()
 router.use((req,res,next)=>{res.set('Cache-Control','no-store');next()})
 router.get('/health',async(_,res)=>{try{await db.ping();res.json({ok:true,version:1})}catch{res.sendStatus(503)}})
 router.use(express.json({limit:'3kb'}))
 let pending=0
 async function allow(key,n){
  const k='nl:limit:'+hash(key)+':'+Math.floor(Date.now()/60000)
  const v=await db.incr(k);if(v===1)await db.expire(k,120)
  return v<=n
 }
 router.post('/:action',async(req,res)=>{
  const error=(status,message)=>res.status(status).json({error:message})
  try{
   const op=req.params.action
   if(op==='session'||op==='logout'){
    const token=/^Bearer ([a-f0-9]{64})$/.exec(req.get('authorization')||'')?.[1]
    if(!token)return error(401,'Sign in again.')
    const key='nl:session:'+hash(token)
    if(op==='logout'){await db.del(key);return res.json({ok:true})}
    const row=await db.get(key)
    if(!row)return error(401,'Session expired. Sign in again.')
    const {id,username}=JSON.parse(row)
    const user=await db.get('nl:user:'+username)
    if(!user||JSON.parse(user).id!==id)return error(401,'Sign in again.')
    return res.json({id,username})
   }
   if(!['register','login'].includes(op))return res.sendStatus(404)
   const {username,password}=req.body||{}
   if(typeof username!=='string'||typeof password!=='string')return error(400,'Missing username or password.')
   const name=username.trim().toLowerCase()
   if(!/^[a-z0-9_]{3,24}$/.test(name)||['riruru','admin','novalink','system','support'].includes(name))return error(400,'Choose another username.')
   if(password.length<10||password.length>128)return error(400,'Use a password with 10–128 characters.')
   const ip=(req.get('x-forwarded-for')||'').split(',').pop().trim()||req.socket.remoteAddress
   if(!await allow('ip:'+ip,30)||!await allow('name:'+name,10)||pending>=3)return error(429,'Please try again in a minute.')
   const key='nl:user:'+name, saved=await db.get(key), user=saved&&JSON.parse(saved)
   const salt=op==='login'&&user?user.salt:crypto.randomBytes(16).toString('hex')
   let proof
   pending++
   try{proof=await derive(password,salt,32,{N:32768,r:8,p:3,maxmem:67108864})}finally{pending--}
   let id
   if(op==='register'){
    id='nl_'+crypto.randomBytes(16).toString('hex')
    if(!await db.set(key,JSON.stringify({id,salt,proof:proof.toString('hex')}),'NX'))return error(409,'Username taken. Sign in or choose another.')
   }else{
    if(!user||!crypto.timingSafeEqual(proof,Buffer.from(user.proof,'hex')))return error(401,'Incorrect username or password.')
    id=user.id
   }
   const token=crypto.randomBytes(32).toString('hex')
   await db.set('nl:session:'+hash(token),JSON.stringify({id,username:name}),'EX',lifetime)
   return res.json({id,username:name,token})
  }catch{ return error(503,'Account store unavailable. Try again shortly.') }
 })
 router.use((err,req,res,next)=>res.status(400).json({error:'Invalid request.'}))
 app.use('/account',router)
}
