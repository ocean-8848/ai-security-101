import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const read=name=>readFileSync(name,'utf8');
const files=readdirSync('src/chapters').filter(f=>f.endsWith('.js')).sort();
const js=['catalog.js',...files.map(f=>'chapters/'+f),'news.js','learning.js','reader.js','app.js'].map(f=>read('src/'+f)).join('\n');
new vm.Script(js);
const test=js.split('/* ---------- 主题 ---------- */')[0]+`\n({DOCS,chapters,BODY,layers,headings,chapterHtml,NEWS,rendered:{home:homeHtml(),start:startHtml(),catalog:catalogHtml(),paths:pathsHtml(),map:learningMap(false),project:learningMap(true),news:newsHtml(),guide:guideHtml(),progress:progressHtml()}})`;
const {DOCS,chapters,BODY,layers,headings,chapterHtml,NEWS,rendered}=vm.runInNewContext(test,{}, {timeout:3000});
assert.equal(new Set(chapters).size,files.length);
assert.equal(chapters.length,files.length);
const done=new Set();
function check(id,chain=[]){
 if(done.has(id))return;
 assert(!chain.includes(id),`前置循环 ${chain} → ${id}`);
 const d=DOCS[id];assert(d?.part,id);
 d.pre.forEach(pre=>check(pre,[...chain,id]));
 assert.equal(BODY[id].length,headings(d).length,id);
 assert.equal(layers[d.part.id].length,BODY[id].length,id);
 assert(BODY[id].every(Boolean),id);
 if(id.startsWith('p')&&id!=='p00')assert(BODY.p00[0].includes(`href="#${id}">${d.code}</a>`),id);
 rendered[id]=chapterHtml(d);done.add(id);
}
for(const id of chapters)check(id);
for(const [from,html] of Object.entries(rendered))for(const [,href] of html.matchAll(/href="#([^"]+)"/g)){
 const [id,section]=href.split('/');assert(DOCS[id],from+' → '+href);
 if(section)assert(rendered[id].includes(`id="${section}"`),from+' → '+href);
}
const output=read('src/page.html').replace('{{style}}',()=>read('src/style.css')).replace('{{script}}',()=>js);
if(process.argv.includes('--check'))assert(output===read('index.html'),'请运行 node build.mjs');
else writeFileSync('index.html',output);
console.log(`检查通过：${done.size} 章，${NEWS.length} 项研究，前置关系、小节及内部链接。`);
