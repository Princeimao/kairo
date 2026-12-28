// Integration check against a local migrated test database. No provider or queue traffic.
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {once} from "node:events";
import {env} from "../src/config/env.js";
import {prisma} from "@kairo/db";
import {app} from "../src/app.js";
import {createSession} from "../src/lib/session.js";
import {resolveUpstream,ownedModel} from "../src/lib/models.js";

assert.ok(["localhost","127.0.0.1"].includes(new URL(env.DATABASE_URL).hostname));
const server=app.listen(0,"127.0.0.1");
await once(server,"listening");
const address=server.address();
assert.ok(address && typeof address==="object");
const root="http://127.0.0.1:"+address.port;
const ids:string[]=[];
async function account(){
 const tag=randomUUID();
 const user=await prisma.user.create({data:{githubId:tag,username:tag,onboardingStep:"DONE"}});
 ids.push(user.id);
 const {token}=await createSession({userId:user.id,userAgent:null,ip:null});
 return {userId:user.id,cookie:"kairo_session="+token};
}
const secret="test-"+randomUUID();
async function request(cookie:string,path:string,method="GET",body?:unknown,status=200){
 const r=await fetch(root+path,{method,headers:{cookie,"content-type":"application/json",origin:env.WEB_URL},body:body?JSON.stringify(body):undefined});
 const text=await r.text();
 assert.ok(!text.includes(secret)&&!text.includes("encryptedKey"));
 assert.equal(r.status,status);
 return text?JSON.parse(text):null;
}
try{
 const a=await account(), b=await account();
 const input={provider:"OpenRouter",modelId:"org/example",apiKey:secret};
 await request("","/models","GET",undefined,401);
 await request(a.cookie,"/models","POST",{...input,url:"https://example.org"},400);
 await request(a.cookie,"/models","POST",{...input,provider:"other"},400);
 const {model}=await request(a.cookie,"/models","POST",input,201);
 assert.deepEqual(Object.keys(model).sort(),["id","modelId","provider"]);
 assert.equal((await request(b.cookie,"/models")).models.length,0);
 await request(b.cookie,"/models/"+model.id,"PATCH",{select:true},404);
 await request(b.cookie,"/models/"+model.id,"DELETE",undefined,404);
 await request(b.cookie,"/runs","POST",{prompt:"test run",modelRef:model.id},400);
 const saved=await prisma.userModel.findUniqueOrThrow({where:{id:model.id}});
 assert.ok(!saved.encryptedKey.includes(secret));
 const alias="private-"+model.id;
 assert.equal(await resolveUpstream(b.userId,model.id,alias),null);
 assert.equal(await resolveUpstream(a.userId,model.id,"invalid"),null);
 assert.ok((await resolveUpstream(a.userId,model.id,alias))?.key===secret);
 const another=await request(a.cookie,"/models","POST",{...input,modelId:"org/other"},201);
 assert.equal((await ownedModel(a.userId)).id,another.model.id);
 await request(a.cookie,"/models/"+model.id,"PATCH",{select:true});
 assert.equal((await ownedModel(a.userId)).id,model.id);
 await request(a.cookie,"/models/"+model.id,"PATCH",{apiKey:secret+"-rotated"});
 assert.ok((await resolveUpstream(a.userId,model.id,alias))?.key===secret+"-rotated");
 await prisma.userModel.update({where:{id:model.id},data:{provider:"OpenAI"}});
 await assert.rejects(resolveUpstream(a.userId,model.id,alias));
 await request(a.cookie,"/models/"+model.id,"DELETE",undefined,204);
 assert.equal(await resolveUpstream(a.userId,model.id,alias),null);
 console.log("Model isolation, key binding, selection, replacement and removal passed.");
}finally{
 server.close();
 await prisma.user.deleteMany({where:{id:{in:ids}}});
 await prisma.$disconnect();
}
