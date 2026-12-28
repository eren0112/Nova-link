const app=require('express')(),assert=require('node:assert/strict')
async function test(db){
require('./accounts')(app,db)
const srv=app.listen(0,'127.0.0.1')
 await new Promise(resolve=>srv.once("listening",resolve))
const call=async(action,username='SkyUser',password='nova unit test only',token='')=>{
 const r=await fetch('http://127.0.0.1:'+srv.address().port+'/account/'+action,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({username,password})})
 return {code:r.status,...await r.json()}
}
try{
const a=await call('register');assert.equal(a.code,200);assert.match(a.id,/^nl_[0-9a-f]{32}$/)
assert.equal((await call('register','skyuser')).code,409)
assert.equal((await call('login','SkyUser','bad password')).code,401)
const b=await call('login','SKYUSER');assert.equal(a.id,b.id);assert.notEqual(a.token,b.token)
const auth=action=>call(action,'','',b.token)
assert.equal((await auth('session')).id,a.id);assert.equal((await auth('logout')).code,200)
assert.equal((await auth('session')).code,401)
assert.equal((await call('register','!')).code,400)
console.log('Registration, unique handles, login, invalid credentials, restore and logout passed')
}finally{srv.close();db.disconnect()}
}
test(new (require('ioredis'))('redis://127.0.0.1:16370',{maxRetriesPerRequest:1}))
