import {mkdir,copyFile} from 'node:fs/promises'
await mkdir('dist',{recursive:true})
for(const file of ['index.html','app.js','style.css','core.js'])await copyFile(file,'dist/'+file)

