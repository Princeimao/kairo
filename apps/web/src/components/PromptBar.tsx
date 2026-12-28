"use client";
import {useState,useRef,type FormEvent} from "react";
import {ArrowUp,Check,ExternalLink,GitBranch,Globe2,Plus,Search,Square,Wrench,X} from "lucide-react";
import {research,type ResearchSearchResponse} from "@/lib/api";
import {ModelPicker,useAccount} from "./account";

export type PromptBarSendDetail={attachments:string[]};
type Props={busy:boolean;onStop:()=>void;onSend:(text:string,detail:PromptBarSendDetail)=>void;onAttach:()=>Promise<string|string[]|void>};

export default function PromptBar({busy,onSend,onAttach,onStop}:Props){
 const {models,busy:saving,open}=useAccount();
 const [draft,write]=useState("");
 const [repo,attach]=useState("");
 const input=useRef<HTMLTextAreaElement>(null);
 const [sources,link]=useState<string[]>([]);
 const text=[draft.trim(),...sources].filter(Boolean).join("\n");
 const fix=/^\/fix\b/.test(draft);
 const valid=draft.replace(/^\/fix\s*/,"").trim().length>=3&&text.length<=8000;
 const submit=()=>{
  if(busy||saving||!valid)return;
  if(!models.length){open("Models");return}
  onSend(text,{attachments:repo?[repo]:[]});write("");link([]);attach("");
 };
 async function chooseRepo(){
  const choice=await onAttach();
  if(choice)attach(typeof choice==="string"?choice:choice[0]);
  input.current?.focus()
 }
 return <div className="composer">
 {(repo||sources.length>0)&&<div className="attachments">
 {repo&&<button onClick={()=>attach("")}><GitBranch/>{repo}<X/></button>}
 {sources.map(s=><button key={s} onClick={()=>link(prev=>prev.filter(row=>row!==s))}><Globe2/><span>{s}</span><X/></button>)}
 </div>}
 <textarea ref={input} aria-label="Task prompt" rows={3} maxLength={8000} value={draft} onChange={e=>{
 const t=e.currentTarget.value;if(t.endsWith("@")&&/(^|\s)@$/.test(t)){void chooseRepo();return}write(t)
 }} onKeyDown={e=>{
 if(e.key==="Enter"&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();submit()}
 }} placeholder="Describe a change, ask about your code, or use /fix…"/>
 {text.length>7800&&<small>{text.length} / 8000 characters</small>}
 <div className="composer-tools">
 <button title="Attach repository" aria-label="Attach repository" onClick={chooseRepo}><GitBranch/><span>Repository</span></button>
 <Research sources={sources} toggle={item=>link(prev=>prev.includes(item)?prev.filter(s=>s!==item):[...prev,item])}/>
 <button className="fix-mode" aria-pressed={fix} title="Toggle fix mode" aria-label="Fix mode" onClick={()=>{write(fix?draft.replace(/^\/fix\s*/,""):"/fix "+draft);input.current?.focus()}}><Wrench/></button>
 <ModelPicker/>
 {busy?<button className="send" aria-label="Stop task" onClick={onStop}><Square/></button>:<button className="send" aria-label={models.length?"Send task":"Set up model"} disabled={!valid||saving} onClick={submit}><ArrowUp/></button>}
 </div>
 </div>
}

function Research({sources,toggle}:{sources:string[];toggle:(text:string)=>void}){
 const dialog=useRef<HTMLDialogElement>(null);
 const [query,setQuery]=useState("");
 const [pending,setPending]=useState(false);
 const [results,setResults]=useState<ResearchSearchResponse>();
 const [error,fail]=useState("");
 async function search(e:FormEvent){
 e.preventDefault();if(pending||query.trim().length<2)return;
 setPending(true);fail("");setResults(undefined);
 try{setResults(await research.search({query:query.trim()}))}
 catch(e){fail(e instanceof Error?e.message:"Search failed")}
 finally{setPending(false)}
 }
 return <>
 <button onClick={()=>dialog.current?.showModal()} aria-label="Research"><Globe2/><span>Research</span></button>
 <dialog className="research-sheet" aria-label="Web research" ref={dialog} onClick={e=>{if(e.target===e.currentTarget)dialog.current?.close()}}>
 <div><header><Globe2/><h2>Web research</h2><button aria-label="Close research" onClick={()=>dialog.current?.close()}><X/></button></header>
 <form onSubmit={search}><Search/><input type="search" aria-label="Research query" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search documentation and articles…"/><button className="solid" disabled={pending||query.trim().length<2}>{pending?"Searching…":"Search"}</button></form>
 <section>
 {error&&<p role="alert">{error}</p>}
 {!results&&!pending&&!error&&<div className="research-empty"><Globe2/><h3>Find a source</h3><p>Search the web and attach links for Kairo to read. Search queries go to Tavily.</p></div>}
 {pending&&<p role="status">Finding sources…</p>}
 {results&&<><p>{results.results.length} results for “{results.query}”</p>{results.answer&&<p>{results.answer}</p>}
 {results.results.map(r=>{
 if(!/^https?:\/\//i.test(r.url)||!URL.canParse(r.url))return null;
 const item=(r.title||"Source")+" — "+r.url;
 const added=sources.includes(item);
 return <article key={r.url}><small>{new URL(r.url).hostname}</small><a href={r.url} target="_blank" rel="noreferrer">{r.title||r.url} <ExternalLink size={15}/></a><p>{r.content}</p>
 <button aria-pressed={added} onClick={()=>toggle(item)}>{added?<Check/>:<Plus/>}{added?"Attached":"Attach to prompt"}</button></article>
 })}</>}
 </section>
 <footer>{sources.length} attached<button className="solid" onClick={()=>dialog.current?.close()}>Back to chat</button></footer>
 </div>
 </dialog>
 </>
}
