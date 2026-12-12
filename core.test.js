import test from 'node:test'
import assert from 'node:assert/strict'
import './core.js'
const {list,check,toggle,valid,monday,shift,ics,derive,seal,unlock}=globalThis.Planner
const task={title:'Плакат',course:'Дизайн',id:'a',date:'2027-01-01',note:'',done:false,steps:[{text:'Макет',done:false}]}
test('Сдача и повторное открытие синхронизируют этапы',()=>{
 const done=toggle(task)
 assert.deepEqual(list([done],'active'),[])
 assert.equal(list([done],'done')[0].steps[0].done,true)
 assert.deepEqual(toggle(done),task)
})
test('Сначала ближайшие, с учётом поиска и фильтра',()=>{
 const first={...task,id:'b',date:'2026-12-31'}
 const items=[task,first,toggle({...task,id:'c'})]
 assert.deepEqual(list(items,'active',' ДИЗ '),[first,task])
 assert.deepEqual(list(items,'all','плак',first.date),[first])
})
test('Воскресенье, Новый год, високосная дата',()=>{
 assert.equal(monday('2027-01-03'),'2026-12-28')
 assert.equal(shift('2028-02-28',1),'2028-02-29')
 assert.equal(valid('2027-02-29'),false)
})
test('Пустое название, повторы и неверные данные отклоняются',()=>{
 for(const data of [[{...task,title:'  '}],[task,task],[{...task,date:'2026-02-31'}],[{...task,steps:[{}]}]])assert.throws(()=>check(data))
})
test('Календарь содержит только активные события, защищает переносы и кириллицу',()=>{
 const out=ics([{...task,note:'А'.repeat(100)+'\nBEGIN:VEVENT,;'},toggle(task)])
 assert.equal(out.split('\r\nBEGIN:VEVENT\r\n').length,2)
 assert.match(out,/DTEND;VALUE=DATE:20270102/)
 assert.ok(out.replaceAll('\r\n ','').includes('\\nBEGIN:VEVENT\\,\\;'))
 assert.ok(out.split('\r\n').every(l=>Buffer.byteLength(l)<=75))
})
test('Другой пароль и подмена шифротекста не открывают планер',async()=>{
 const salt=crypto.getRandomValues(new Uint8Array(16)),pass=crypto.randomUUID()
 const key=await derive(pass,salt),raw=await seal([task],key,salt)
 assert.ok(!raw.includes(task.title))
 assert.notEqual(raw,await seal([task],key,salt))
 assert.deepEqual((await unlock(raw,pass)).tasks,[task])
 await assert.rejects(unlock(raw,crypto.randomUUID()))
 const obj=JSON.parse(raw);obj.data[0]^=1
 await assert.rejects(unlock(JSON.stringify(obj),pass))
})
