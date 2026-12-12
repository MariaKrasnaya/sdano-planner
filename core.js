const pad=n=>String(n).padStart(2,'0')
function today(d=new Date()){return [d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-')}
function shift(d,n){return new Date(Date.parse(d+'T00:00:00Z')+n*86400000).toISOString().slice(0,10)}
function monday(d){return shift(d,-((new Date(d).getUTCDay()+6)%7))}
function valid(d){return /^20\d\d-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&shift(d,0)===d}
function check(tasks){
 const good=(s,n)=>typeof s==='string'&&s.trim()&&s.length<=n
 if(!Array.isArray(tasks)||new Set(tasks.map(t=>t.id)).size!==tasks.length)throw Error('Ошибка списка')
 for(const t of tasks){
  if(!good(t.id,100)||!good(t.title,120)||!good(t.course,80)||!valid(t.date)||typeof t.done!=='boolean'||
    typeof t.note!=='string'||t.note.length>1000||!Array.isArray(t.steps)||t.steps.length>20||
    t.steps.some(s=>!good(s.text,100)||typeof s.done!=='boolean'))throw Error('Проверьте поля и этапы.')
 }
 return tasks
}
function toggle(t){return {...t,done:!t.done,steps:t.steps.map(s=>({...s,done:!t.done}))}}
function list(tasks,filter,q='',date=''){
 return tasks.filter(t=>(!date||t.date===date)&&(filter==='all'||t.done===(filter==='done'))&&
 (t.title+' '+t.course).toLowerCase().includes(q.trim().toLowerCase())).sort((a,b)=>a.date.localeCompare(b.date))
}
function ics(tasks){
 const escape=s=>s.replace(/\\/g,'\\\\').replace(/\r\n?|\n/g,'\\n').replace(/[,;]/g,'\\$&')
 const fold=s=>{
  let line='',bytes=0
  for(const c of s){
   const size=new TextEncoder().encode(c).length
   if(bytes+size>75){line+='\r\n ';bytes=1}
   line+=c;bytes+=size
  }
  return line
 }
 const stamp=new Date().toISOString().replace(/[-:]|\.\d{3}/g,'')
 return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Sdano//Study Planner//RU',...list(tasks,'active').flatMap(t=>[
  'BEGIN:VEVENT','UID:'+escape(t.id)+'@sdano','DTSTAMP:'+stamp,'DTSTART;VALUE=DATE:'+t.date.replaceAll('-',''),
  'DTEND;VALUE=DATE:'+shift(t.date,1).replaceAll('-',''),'SUMMARY:'+escape(t.title+' · '+t.course),
  'DESCRIPTION:'+escape([t.note,...t.steps.filter(s=>!s.done).map(s=>s.text)].join('\n')),'END:VEVENT'
 ]),'END:VCALENDAR',''].map(fold).join('\r\n')
}
async function derive(password,salt){
 const raw=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveKey'])
 return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},raw,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}
async function seal(tasks,key,salt){
 const iv=crypto.getRandomValues(new Uint8Array(12))
 const data=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(JSON.stringify(check(tasks))))
 return JSON.stringify({salt:[...salt],iv:[...iv],data:[...new Uint8Array(data)]})
}
async function unlock(raw,password){
 const record=JSON.parse(raw),salt=new Uint8Array(record.salt),key=await derive(password,salt)
 const data=await crypto.subtle.decrypt({name:'AES-GCM',iv:new Uint8Array(record.iv)},key,new Uint8Array(record.data))
 return {tasks:check(JSON.parse(new TextDecoder().decode(data))),key,salt}
}
globalThis.Planner={today,shift,valid,monday,check,toggle,list,ics,derive,seal,unlock}
