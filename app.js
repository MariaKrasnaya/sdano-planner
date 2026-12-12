'use strict'
const $=id=>document.getElementById(id)
const node=(tag,text,cls='')=>Object.assign(document.createElement(tag),{textContent:text,className:cls})
const fmt=(d,options={day:'numeric',month:'long'})=>new Date(d+'T12:00:00').toLocaleDateString('ru-RU',options)
const guest='sdano.tasks.v1',form=$('form'),login=$('login')
let tasks=[],vault=null,raw=null,locked=false,filter='active',date='',week=monday(today()),edited,timer
function demo(){
 return [
 ['Собрать прототип приложения','Продуктовый дизайн',0,['Продумать сценарий','Связать экраны','Проверить переходы']],
 ['Подготовить рендеры фена','Промышленный дизайн',2,['Выставить свет','Сохранить ракурсы']],
 ['Сверстать плакат','Типографика',4,[]],
 ['Выбрать тему проекта','История дизайна',-1,[]]
 ].map(([title,course,n,steps],i)=>({id:'demo-'+i,title,course,date:shift(today(),n),note:'',steps:steps.map((text,j)=>({text,done:j===0})),done:n<0}))
}
function loadGuest(){
 vault=null;locked=false;tasks=[]
 try{
  raw=localStorage.getItem(guest)
  tasks=raw===null?demo():check(JSON.parse(raw).map(t=>({steps:[],...t})))
  if(raw===null){const initial=JSON.stringify(tasks);localStorage.setItem(guest,initial);raw=initial}
 }catch{locked=true}
 resetView()
}
function resetView(){
 edited=null;form.reset();login.reset();$('error').textContent=locked?'Не удалось открыть хранилище. Запись отключена, исходные данные сохранены.':''
 $('search').value='';filter='active';date='';week=monday(today());render()
}
function notify(text){
 clearTimeout(timer);$('toast').textContent=text
 timer=setTimeout(()=>$('toast').textContent='',2500)
}
function warn(msg){(document.querySelector('dialog[open] [role=alert]')||$('error')).textContent=msg}
async function save(value,message){
 if(locked)return warn('Хранилище недоступно.')
 const slot=vault?.slot||guest,previous=raw
 try{
  check(value)
  const data=vault?await seal(value,vault.key,vault.salt):JSON.stringify(value)
  if(previous!==localStorage.getItem(slot)||slot!==(vault?.slot||guest))throw Error('conflict')
  localStorage.setItem(slot,data);raw=data;tasks=value
  $('error').textContent='';render();notify(message);return true
 }catch(e){warn(e.message==='conflict'?'Список изменился в другой вкладке. Обновите страницу.':'Не удалось сохранить. Проверьте доступ к хранилищу.');render();return false}
}
function render(){
 $('profile').textContent=vault?'● '+vault.alias+' · Выйти':'Гостевой режим ↗'
 $('add').disabled=locked
 const count=tasks.filter(t=>t.done).length,pct=tasks.length?Math.round(count/tasks.length*100):0
 $('score').textContent=count+' из '+tasks.length
 $('remaining').textContent=tasks.length===count?(count?'Всё готово!':'Добавьте задание'):'В работе · '+(tasks.length-count)
 $('percent').textContent=pct+'%';$('arc').setAttribute('stroke-dasharray',pct+' 100')
 $('export').disabled=count===tasks.length
 const last=shift(week,6),month=d=>fmt(d,{month:'long'})
 const caption=(month(week)===month(last)?'':month(week)+' — ')+month(last)+' '+last.slice(0,4)
 $('month').textContent=caption[0].toUpperCase()+caption.slice(1)
 $('days').replaceChildren()
 for(let i=0;i<7;i++){
  const d=shift(week,i),b=node('button','',d===today()?'current':'')
  b.append(node('small',['Пн','Вт','Ср','Чт','Пт','Сб','Вс'][i]),node('b',Number(d.slice(-2))),node('span','•'.repeat(Math.min(3,tasks.filter(t=>!t.done&&t.date===d).length))))
  b.setAttribute('aria-label',fmt(d));b.setAttribute('aria-pressed',date===d)
  b.onclick=()=>{date=date===d?'':d;render()};$('days').append(b)
 }
 for(const b of $('filters').children)b.setAttribute('aria-pressed',filter===b.id)
 $('reset').hidden=!date
 if(date)$('reset').textContent=fmt(date)+' ×'
 const shown=list(tasks,filter,$('search').value,date)
 $('cards').replaceChildren(...shown.map(card))
 if(!shown.length)$('cards').append(node('p',date||$('search').value?'Ничего не найдено. Измените дату или поиск.':filter==='done'?'Здесь появятся сданные задания.':'Заданий пока нет. Добавьте новое.','empty'))
}
function card(t,i){
 const box=node('article','','c'+i%4+(t.done?' completed':'')),row=node('div','','row')
 const change=(value,msg)=>save(tasks.map(x=>x===t?value:x),msg)
 const b=node('button',t.done?'✓':'','check')
 b.setAttribute('aria-label',(t.done?'Вернуть в работу ':'Сдать ')+t.title)
 b.onclick=()=>change(toggle(t),t.done?'Возвращено в работу':'Задание сдано')
 const title=node('button','','title')
 title.append(node('small',t.course),node('strong',t.title))
 title.onclick=()=>openEdit(t)
 const due=node('div','','due')
 due.append(node('b',fmt(t.date,t.date.slice(0,4)===today().slice(0,4)?undefined:{day:'numeric',month:'short',year:'numeric'})),node('small',t.done?'Сдано':t.date<today()?'Срок прошёл':t.date===today()?'Сегодня':t.date===shift(today(),1)?'Завтра':fmt(t.date,{weekday:'long'})))
 const arrow=node('button','↗','arrow')
 arrow.setAttribute('aria-label','Изменить '+t.title);arrow.onclick=title.onclick
 row.append(b,title,due,arrow);box.append(row)
 if(t.steps.length){
  const steps=node('div','','steps')
  t.steps.forEach((s,j)=>{
   const chip=node('button',(s.done?'✓ ':'○ ')+s.text)
   chip.setAttribute('aria-pressed',s.done)
   chip.onclick=()=>{
    const updated=t.steps.map((v,k)=>k===j?{...v,done:!v.done}:v)
    const done=updated.every(v=>v.done)
    change({...t,steps:updated,done},done?'Все этапы готовы. Задание сдано':'Этап обновлён')
   }
   steps.append(chip)
  });box.append(steps)
 }
 return box
}
function openEdit(t){
 edited=t;form.reset();form.querySelector('[role=alert]').textContent=''
 $('modalTitle').textContent=t?'Изменить задание':'Новое задание'
 $('remove').hidden=!t
 for(const name of ['title','course','note'])form.elements[name].value=t?.[name]||''
 form.elements.date.value=t?.date||date||today()
 form.elements.steps.value=t?.steps.map(s=>s.text).join('\n')||''
 $('edit').showModal()
}
$('add').onclick=()=>openEdit(null)
form.onsubmit=async e=>{
 e.preventDefault()
 const values=Object.fromEntries(new FormData(form))
 for(const k in values)values[k]=values[k].trim()
 if(!values.title||!values.course)return warn('Заполните название и предмет без пустых строк.')
 const old=[...(edited?.steps||[])]
 values.steps=values.steps.split('\n').map(s=>s.trim()).filter(Boolean).map(text=>{
  const i=old.findIndex(s=>s.text===text)
  return i<0?{text,done:false}:old.splice(i,1)[0]
 })
 if(values.steps.length>20||values.steps.some(s=>s.text.length>100))return warn('До 20 этапов по 100 символов.')
 const item={...values,id:edited?.id||crypto.randomUUID(),done:values.steps.length?values.steps.every(s=>s.done):!!edited?.done}
 const updated=edited?tasks.map(t=>t===edited?item:t):[...tasks,item]
 if(await save(updated,'Задание сохранено')){
  $('edit').close();filter=item.done?'done':'active';date='';week=monday(item.date);$('search').value='';render()
 }
}
$('remove').onclick=async()=>{if(confirm('Удалить задание?')&&await save(tasks.filter(t=>t!==edited),'Задание удалено'))$('edit').close()}
for(const b of document.querySelectorAll('.close'))b.onclick=()=>b.closest('dialog').close()
for(const b of $('filters').children)b.onclick=()=>{filter=b.id;render()}
$('search').oninput=render
$('reset').onclick=()=>{date='';render()}
for(const [id,n] of [['prev',-7],['next',7],['now',0]])$(id).onclick=()=>{week=n?shift(week,n):monday(today());date=n?'':today();render()}
$('export').onclick=()=>{
 const link=node('a','');link.href=URL.createObjectURL(new Blob([ics(tasks)],{type:'text/calendar;charset=utf-8'}))
 link.download='sdano.ics';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000)
 notify('В календарь выгружены все задания в работе')
}
$('privacy').onclick=$('profile').onclick=()=>{
 login.reset();login.querySelector('[role=alert]').textContent=''
 for(const id of ['credentials','create','enter'])$(id).hidden=!!vault
 $('logout').hidden=!vault;$('account').showModal()
}
$('logout').onclick=()=>{$('account').close();loadGuest();notify('Вы в гостевом режиме')}
$('account').onclose=()=>login.reset()
login.onsubmit=async e=>{
 e.preventDefault()
 const alias=login.elements.alias.value.trim(),password=login.elements.pass.value
 if(!alias||password.trim().length<8)return warn('Укажите имя и пароль от 8 символов.')
 const slot='sdano.private.'+alias.toLowerCase(),creating=e.submitter===$('create')
 $('enter').disabled=$('create').disabled=true
 try{
  let data=localStorage.getItem(slot),session
  if(creating){
   if(data!==null)return warn('Это имя занято. Войдите или выберите другое.')
   const salt=crypto.getRandomValues(new Uint8Array(16)),key=await derive(password,salt)
   session={key,salt,tasks:[]};data=await seal([],key,salt)
   if(!$('account').open||localStorage.getItem(slot)!==null)return
   localStorage.setItem(slot,data)
  }else{
   if(!data)throw Error()
   session=await unlock(data,password)
  }
  if(!$('account').open)return
  vault={slot,alias,key:session.key,salt:session.salt};tasks=session.tasks;raw=data;locked=false
  $('account').close();resetView();notify('Личный планер открыт')
 }catch{warn(creating?'Не удалось создать планер. Проверьте доступ к хранилищу.':'Проверьте имя и пароль на этом устройстве.')}
 finally{$('enter').disabled=$('create').disabled=false}
}
loadGuest()
