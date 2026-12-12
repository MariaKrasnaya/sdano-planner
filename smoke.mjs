import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {randomUUID} from 'node:crypto'
const url=process.argv[2]||'http://127.0.0.1:5173/'
const browser=await chromium.launch()
try{
 const page=await browser.newPage({locale:'ru-RU',acceptDownloads:true})
 page.setDefaultTimeout(9000)
 const errors=[]
 page.on('pageerror',err=>errors.push(err.message))
 const el=s=>page.locator(s),click=s=>el(s).click(),fill=(s,v)=>el(s).fill(v)
 const load=async()=>{await page.goto(url);await el('#days button').first().waitFor()}
 const title='Проверка '+randomUUID().slice(0,6)
 const card=el('article').filter({hasText:title})
 const add=async(steps='')=>{
  await click('#add')
  await fill('[name=title]','   ');await fill('[name=course]','Дизайн')
  await click('#save');await el('#form [role=alert]').filter({hasText:'Заполните'}).waitFor()
  await fill('[name=title]',title);await fill('[name=steps]',steps)
  await click('#save');await card.waitFor()
 }
 await load()
 if(url.startsWith('https:')){
  for(const file of ['index.html','app.js','style.css','core.js']){
   const response=await page.request.get(new URL(file,url).href)
   assert.equal(response.status(),200)
   assert.deepEqual(await response.body(),await readFile(file),'Версия отличается: '+file)
  }
  console.log('Public files match this commit')
 }
 await add('Эскиз\nМакет')
 await card.locator('.steps button').first().click()
 const download=page.waitForEvent('download')
 await click('#export')
 const calendar=await readFile(await (await download).path(),'utf8')
 assert.ok(calendar.includes(title))
 await card.locator('.steps button').last().click()
 await click('#done');await card.waitFor()
 await page.reload();await click('#done');await card.waitFor()
 console.log('Validation, steps, export, completion and reload OK')
 await page.setViewportSize({width:375,height:812})
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 await card.locator('.check').click();await click('#active');await card.waitFor()
 await card.locator('.title').click();await fill('[name=course]','Шрифт');await click('#save')
 await fill('#search','Шрифт');await card.waitFor()
 page.once('dialog',d=>d.accept())
 await card.locator('.title').click();await click('#remove');await card.waitFor({state:'detached'})
 console.log('Mobile editing, search, reopening and deletion OK')
 const pass=randomUUID()
 const access=async(alias,button,password=pass)=>{
  await click('#profile');await fill('[name=alias]',alias);await fill('[name=pass]',password);await click(button)
  await el('#account').waitFor({state:'hidden'})
 }
 const logout=async()=>{await click('#profile');await click('#logout')}
 await access('A','#create');await add();await page.reload();await el('#days button').first().waitFor()
 assert.equal(await card.count(),0)
 await access('B','#create');assert.equal(await card.count(),0);await logout()
 await access('A','#enter');await card.waitFor()
 assert.deepEqual(errors,[])
 console.log('Protected storage, guest and second profile isolation OK')
}finally{await browser.close()}
