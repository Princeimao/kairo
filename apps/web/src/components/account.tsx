"use client";
import {createContext,useContext,useState,useEffect,useRef,useCallback,type ReactNode,type FormEvent} from "react";
import {useRouter,usePathname} from "next/navigation";
import {Check, ChevronDown, CircleUserRound, Clock3, Cpu, Ellipsis, KeyRound, LockKeyhole, LogOut, Plus, Puzzle, Trash2, X} from "lucide-react";
import {apiFetch,auth,githubLoginUrl,type PublicUser} from "@/lib/api";
import {safeAvatarUrl} from "@/lib/utils";
import {SkillsSection,SchedulesSection} from "./preferences";

type Model={id:string;provider:string;modelId:string};
type Catalog={models:Model[];providers:string[]};
const tabs=[["Profile",CircleUserRound],["Models",Cpu],["Skills",Puzzle],["Schedules",Clock3]] as const;
type Tab=typeof tabs[number][0];
type Account=Catalog & {user:PublicUser|null;open:(tab:Tab)=>void;choose:(id:string)=>void;busy:boolean;error:string;save:(path:string,method:string,body?:unknown)=>Promise<boolean>};
const AccountContext=createContext<Account|null>(null);
export function useAccount(){
 const data=useContext(AccountContext);
 if(!data)throw new Error("Account context missing");
 return data;
}

export function AccountProvider({children,user}:{children:ReactNode;user:PublicUser|null}){
 const router=useRouter(),path=usePathname();
 const [tab,open]=useState<Tab|null>(null);
 const [catalog,setCatalog]=useState<Catalog>({models:[],providers:[]});
 const [busy,setBusy]=useState(true);
 const [error,setError]=useState("");
 const load=useCallback(async(signal?:AbortSignal)=>{
 const result=await apiFetch<Catalog>("/models",{cache:"no-store",signal});
 if(!signal?.aborted)setCatalog(result);
 },[]);
 useEffect(()=>{
 const controller=new AbortController();
 load(controller.signal).catch(()=>{if(!controller.signal.aborted)setError("Could not load models. Check the API connection.")}).finally(()=>{if(!controller.signal.aborted)setBusy(false)});
 return ()=>controller.abort();
 },[load]);
 async function save(route:string,method:string,body?:unknown){
 setBusy(true);setError("");
 try{
 if(method!=="GET")await apiFetch("/models"+route,{method,body:body?JSON.stringify(body):undefined});
 await load();
 return true;
 }catch(e){setError(e instanceof Error?e.message:"Could not update models.");return false}
 finally{setBusy(false)}
 }
 const choose=(id:string)=>{if(!busy)void save("/"+id,"PATCH",{select:true})};
 const active=tab??(path==="/settings"?"Profile":null);
 return <AccountContext.Provider value={{...catalog,user,busy,error,choose,save,open}}>
 {children}
 {active&&<Settings tab={active} close={()=>{open(null);if(path==="/settings")router.replace("/dashboard")}}/>}
 </AccountContext.Provider>
}

export function Avatar(){
 const {user}=useAccount();
 const src=safeAvatarUrl(user?.avatarUrl??null);
 // eslint-disable-next-line @next/next/no-img-element
 return src?<img className="persona" width={38} height={38} src={src} alt=""/>:<span className="persona">{user?.username[0]?.toUpperCase()??"K"}</span>
}

export function ModelPicker(){
 const {models,choose,busy,error,open}=useAccount();
 const current=models[0];
 return <div className="model-picker">
 {current?<label title={current.provider+" / "+current.modelId}><Cpu size={16}/><span>{current.modelId}</span><ChevronDown size={14}/>
 <select aria-label="Select model" value={current.id} disabled={busy} onChange={e=>e.target.value==="manage"?open("Models"):choose(e.target.value)}>
 {models.map(m=><option key={m.id} value={m.id}>{m.provider} · {m.modelId}</option>)}<option value="manage">Manage models…</option>
 </select></label>:<button type="button" disabled={busy} onClick={()=>open("Models")}><Plus size={15}/>{busy?"Loading…":"Add model"}</button>}
 {error&&<button type="button" title={error} aria-label="Model error" onClick={()=>open("Models")}>!</button>}
 </div>
}

function Settings({tab,close}:{tab:Tab;close:()=>void}){
 const ref=useRef<HTMLDialogElement>(null);
 const {user,open,models}=useAccount();
 const [failure,fail]=useState(false);
 useEffect(()=>{const dialog=ref.current!;dialog.showModal();return ()=>dialog.close()},[]);
 return <dialog className="pref-dialog" aria-label="Account settings" ref={ref} onCancel={close} onClick={e=>{if(e.target===e.currentTarget)close()}}>
 <div className="pref-grid">
 <aside><div className="profile-name"><Avatar/><div><strong>{user?.name||user?.username||"Kairo"}</strong><small>Personal workspace</small></div></div>
 <nav>{tabs.map(([name,Icon])=><button key={name} aria-pressed={tab===name} onClick={()=>open(name)}><Icon size={17}/>{name}</button>)}</nav>
 </aside>
 <div className="pref-body" key={tab}>
 <header><h2>{tab}</h2><button aria-label="Close settings" onClick={close}><X size={20}/></button></header>
 {tab==="Profile"?<div className="profile-page">
 <div className="profile-banner"><span className="orbit-logo"/></div>
 <h3>{user?.name||user?.username}</h3>
 <p>{user?.email||"Personal account"}</p>
 <div className="pref-row"><span>GitHub · @{user?.username}</span><a href={githubLoginUrl}>Reconnect</a></div>
 <div className="pref-row"><span>Default model</span><button onClick={()=>open("Models")}>{models[0]?.modelId??"Add model"} <Ellipsis size={17}/></button></div>
 <button className="leave" onClick={async()=>{try{await auth.logout();window.location.replace("/login")}catch{fail(true)}}}><LogOut size={16}/>Sign out</button>
 {failure&&<p role="alert">Sign out failed. Try again.</p>}
 </div>:tab==="Models"?<ModelSettings/>:tab==="Skills"?<SkillsSection/>:<><p className="schedule-model">New or resumed schedules use <strong>{models[0]?.modelId??"a saved model"}</strong>. <button onClick={()=>open("Models")}>Change model</button></p><SchedulesSection/></>}
 </div>
 </div>
 </dialog>
}

function ModelSettings(){
 const {models,providers,busy,error,save,choose}=useAccount();
 const [edit,setEdit]=useState<Model|null>(null);
 async function submit(event:FormEvent<HTMLFormElement>){
 event.preventDefault();
 const form=event.currentTarget;
 const data=Object.fromEntries(new FormData(form));
 const key=form.elements.namedItem("apiKey") as HTMLInputElement;
 key.value="";
 const ok=await save(edit?"/"+edit.id:"",edit?"PATCH":"POST",data);
 if(ok){form.reset();setEdit(null)}
 }
 return <div className="model-settings">
 <p>Only models you save here appear in your workspace. The selected model handles new messages. Your provider may charge for usage.</p>
 {models.map((m,i)=><div className="pref-row" key={m.id}>
 <button type="button" disabled={busy} onClick={()=>choose(m.id)} aria-pressed={!i} className="model-name"><span>{i===0?<Check size={16}/>:<Cpu size={16}/>}</span><div>{m.modelId}<small>{m.provider}{i===0?" · Selected":""}</small></div></button>
 <button disabled={busy} aria-label={"Replace key for "+m.modelId} title="Replace key" onClick={()=>setEdit(m)}><KeyRound size={17}/></button>
 <button disabled={busy} aria-label={"Remove "+m.modelId} title="Remove model" onClick={async()=>{if(window.confirm("Remove "+m.modelId+" and its key? Linked schedules will pause and active runs may stop.")){if(await save("/"+m.id,"DELETE"))setEdit(null)}}}><Trash2 size={17}/></button>
 </div>)}
 {error&&<p role="alert">{error} <button onClick={()=>save("","GET")}>Reload</button></p>}
 <form key={edit?.id??"new"} onSubmit={submit} autoComplete="off">
 <h3>{edit?"Replace key · "+edit.modelId:"Add a model"}</h3>
 {!edit&&<><label>Provider<select name="provider" required defaultValue=""><option disabled value="">Choose a provider</option>{providers.map(p=><option key={p}>{p}</option>)}</select></label>
 <label>Model ID<input name="modelId" placeholder="Exact ID from your provider" required maxLength={160} spellCheck={false}/></label></>}
 <label>API key<input type="password" name="apiKey" required autoComplete="new-password" spellCheck={false} placeholder="Paste your provider key" minLength={12} maxLength={2048}/></label>
 <p><LockKeyhole size={16}/>Encrypted on the server. You can replace or delete this key, but can’t view it again.</p>
 <button disabled={busy||!providers.length} className="solid">{busy?"Please wait…":edit?"Replace key":"Save and select"}</button>
 {edit&&<button type="button" onClick={()=>setEdit(null)}>Cancel</button>}
 </form>
 </div>
}
