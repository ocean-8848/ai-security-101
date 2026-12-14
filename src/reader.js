const layers={base:[0,0,0,0,2,1,0,1],s:[0,0,0,0,0,2,2,2,1,0,2,0,1],a:[0,0,0,0,0,2,2,2,1,2,0,1],camp:[0,1,1,1,1,2,1],tpl:[0,0,1,1,2]};
function headings(d){
 const labels=[...SUBS[d.part.id]];
 if(['s18','s26','s27'].includes(d.id))labels.splice(2,3,'2. 适用范围与风险来源','3. 要求与依据','4. 工程控制');
 if(d.id==='s19')labels.splice(2,3,'2. 风险来源','3. 案例分类总表','4. 反复出现的模式');
 return labels;
}
function chapterHtml(d){
 const id=d.id,k=d.part.id,titles=headings(d),jump=i=>`#${id}/sec-${i+1}`;
 const groups=['理解','实践','企业落地'].map((t,j)=>`<div><b>${t}</b>${titles.map((title,i)=>layers[k][i]===j?`<a href="${jump(i)}">${esc(title)}</a>`:'').join('')}</div>`);
 const research=latestHtml(id);
 return `<div class="eyebrow">${esc(d.group.name)} ${d.owasp?`<span class="chip">OWASP ${esc(d.owasp)} · 2026</span>`:''}</div><h1>${d.code} ${esc(d.title)}</h1>
 <p>${esc(d.one)}</p>${id==='f00'?'<div class="base">第一次来？先读<a href="#start">一张工单，两个安全问题</a>，或直接做<a href="#f00/sec-6">纸面练习</a>。</div>':''}
 <details class="fold"><summary>学习要点与前置章节</summary>${d.pts.map(t=>`<p>${esc(t)}</p>`).join('')}前置：${d.pre.map(ln).join('、')||'无'}</details>
 <nav class="toc" aria-label="按阅读目标跳转">${groups.join('')}</nav>
 ${research?`<a href="#${id}/latest">本章研究与来源 →</a>`:''}
 <div class="actions">${marks.map((label,i)=>tick(id+i,label)).join('')}<a href="#progress">我的进度</a></div>
 ${titles.map((title,i)=>`<h2 id="sec-${i+1}"><a class="anchor" href="${jump(i)}">${esc(title)}</a></h2>${i==={camp:1,s:8,a:8,base:5}[k]?'<div class="camp">验证范围 · 历史复测采用模拟模型（V2），外部工具仅检查命令与配置（V1）。不代表真机验证。<a href="#catalog/versions">查看记录</a></div>':''}${BODY[id][i]}`).join('')}${research}<a href="#${id}" class="icon-btn back">↑ 章首目录</a>`;
}
let indexRows,library;
function buildIndex(){
 if(indexRows)return;
 indexRows=[];library=[];
 function add(target,label,text){indexRows.push({target,label,text,lower:text.toLowerCase()});}
 const template=document.createElement('template');
 for(const id of chapters){
  const d=DOCS[id],titles=headings(d);
  add(id,d.code+' '+d.title,[d.code,d.title,d.one,...d.pts,d.owasp].join(' '));
  [...BODY[id],latestHtml(id)].forEach((html,i)=>{
   if(!html)return;
   const title=titles[i]||'最新研究',target=id+'/'+(titles[i]?'sec-'+(i+1):'latest');
   template.innerHTML=html;
   const root=template.content;
   add(target,d.code+' · '+title,title+' '+root.textContent.replace(/\s+/g,' '));
   for(const tr of root.querySelectorAll('tbody tr')){
    const cells=Array.from(tr.cells,c=>c.textContent.trim());
    const control=/^[A-Z0-9]+-C\d+$/.test(cells[0]);
    if(control||title.includes('术语表'))library.push({target,kind:control?'控制':'术语',cells});
   }
  });
 }
 for(const n of NEWS)add(n.ch+'/'+n.anchor,n.title,[n.org,n.title,n.sum,n.src].join(' '));
 for(const [id,t] of Object.entries(pages)){
  template.innerHTML=({start:startHtml,paths:pathsHtml,project:()=>learningMap(true),guide:guideHtml}[id]||(()=>''))();
  add(id,t,t+' '+template.content.textContent);
 }
}
function libraryHtml(){buildIndex();return `<h1>术语与控制库</h1><p>从原章表格汇集，保留不同场景下的定义。点击来源查看完整要求。</p><input class="search" type="search" aria-label="筛选术语与控制" id="filter" placeholder="输入术语、英文名或控制编号"><div id="entries">${entries('')}</div>`;}
function entries(term){return ['术语','控制'].map(kind=>{
 const rows=library.filter(r=>r.kind===kind&&r.cells.join(' ').toLowerCase().includes(term.toLowerCase().trim()));
 return `<details class="fold" ${term?'open':''}><summary>${kind} · ${rows.length} 条</summary>${rows.map(({target,cells})=>`<p><b>${esc(cells[0])}</b>　${esc(cells.slice(1,3).join(' · '))}　<a href="#${target}">${target.slice(0,3).toUpperCase()} ↗</a></p>`).join('')}</details>`;
 }).join('');}
function search(q){
 q=q.trim().toLowerCase();const box=$('#results');box.hidden=!q;$('#navGroups').hidden=!!q;
 if(!q)return;
 buildIndex();const hits=indexRows.filter(r=>r.lower.includes(q));
 hits.sort((a,b)=>Number(b.label.toLowerCase().includes(q))-Number(a.label.toLowerCase().includes(q)));
 box.innerHTML=`<small>${hits.length} 个结果</small>`+hits.map(r=>{
  const i=r.lower.indexOf(q),end=i+q.length;
  return `<a class="result" href="#${r.target}"><b>${esc(r.label)}</b><span>${esc(r.text.slice(Math.max(i-20,0),i))}<mark>${esc(r.text.slice(i,end))}</mark>${esc(r.text.slice(end,end+35))}</span></a>`;
 }).join('');
}
function route(){
 let [id,anchor]=location.hash.slice(1).split('/');if(!DOCS[id])id='home';
 const d=DOCS[id];if(d.part){study.last=id;save();}
 const views={home:homeHtml,start:startHtml,map:()=>learningMap(false),project:()=>learningMap(true),paths:pathsHtml,news:newsHtml,guide:guideHtml,catalog:catalogHtml,library:libraryHtml,progress:progressHtml};
 $('#view').innerHTML=(d.part?chapterHtml(d):views[id]())+pager(id);
 if(id==='library')$('#filter').oninput=e=>{$('#entries').innerHTML=entries(e.target.value);};
 document.title=d.title+' · AI 安全学习站';markNav(id);labelCells();document.body.classList.remove('menu-open');
 const target=anchor&&document.getElementById(anchor);if(target)target.scrollIntoView();else window.scrollTo(0,0);
}
