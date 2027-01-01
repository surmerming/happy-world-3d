import {chromium} from 'playwright-core'
import fs from 'node:fs'
const cover=JSON.parse(fs.readFileSync('episode.json')).cover
fs.mkdirSync('发布包',{recursive:true})
const b=await chromium.launch({channel:'chrome'})
const p=await b.newPage()
await p.setContent('<img src="data:image/png;base64,'+fs.readFileSync('hero.png').toString('base64')+'">')
for(let [w,h,id] of [[1440,1920,'3x4'],[1920,1440,'4x3']]){
let data=await p.evaluate(async([w,h,id,[first,last,sub]])=>{
let img=document.querySelector('img');await img.decode()
let cv=document.createElement('canvas');cv.width=w;cv.height=h;let c=cv.getContext('2d')
c.fillStyle='#010f20';c.fillRect(0,0,w,h)
const v=w<h, tall=id==='9x16', wide=id==='16x9'
const [a,x,y]=v?(tall?[1190,-55,601]:[1370,35,454]):wide?[1090,812,4]:[1160,730,136]
c.drawImage(img,x,y,a,a)
let col='#70f7e4',gold='#ffbc55'
function label(s,x,y,font,clr,stroke=0,align='left'){
 c.textAlign=align;c.font='900 '+font+'px "PingFang SC","Heiti SC",sans-serif';c.lineJoin='round';c.fillStyle=c.strokeStyle=clr;c.lineWidth=stroke
 if(stroke)c.strokeText(s,x,y)
 c.fillText(s,x,y)
}
const bx=v?w*.068:93,by=v?(tall?142:87):wide?201:254
c.save();c.translate(bx,by);c.transform(1,0,-.24,1,0,0);c.fillStyle=col;c.fillRect(0,0,15,45);c.fillRect(25,0,7,45);c.restore()
label('欢乐天地  ·  HAPPY WORLD',bx+55,by+37,43,col,1)
if(v&&!tall){
 label(first,86,370,Math.min(165,644/first.length),'#ffffff',7)
 label(last,751,370,Math.min(165,640/last.length),gold,7)
}else{
 let sz=(tall?201:wide?170:149)*4/Math.max(4,first.length,last.length)
 let top=tall?404:wide?492:563
 label(first,bx-9,top,sz,'white',sz*.042)
 label(last,bx-9,top+sz*1.12,sz,gold,sz*.042)
}
if(v){
label(sub,100,468,53,'#c4e8f8',1)
}
if(!v){
 c.fillStyle=col;c.fillRect(bx,wide?785:858,92,6)
 label(sub,bx,wide?885:962,57,'#c4e8f8',1)
}
if(tall)label(sub,540,1790,53,'#c4e8f8',1,'center')
return cv.toDataURL('image/jpeg',.963).split(',')[1]
},[w,h,id,cover])
fs.writeFileSync('发布包/封面-'+id+'.jpg',Buffer.from(data,'base64'))
}
await b.close()
