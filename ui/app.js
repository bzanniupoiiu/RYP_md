lucide.createIcons()
const $=s=>document.querySelector(s),raw=$('textarea'),bridge=window.chrome?.webview
const welcome=`# 桃笺

写下今天的第一行。

用 **Ctrl + O** 打开文档，或按 **Ctrl + N** 新建一页。

> 按 F8 隐藏侧栏与工具栏，专心写作。
`
let active,scale=100,timer,loading=false,baseline='',serial=0,quitting=false
const tabs=new Map(), restoring=[]
const images=new Map()
function value(){
 if(!raw.hidden)return raw.value
 let md=editor.getValue()
 if(md.includes('data:image/'))for(const [data,path] of images)md=md.split(data).join(path)
 return md
}
function post(cmd,text='',id=active?.id||''){bridge?.postMessage({cmd,text,id})}
function snapshot(){
 if(!active||loading)return
 const text=value()
 if(text===baseline)return
 baseline=text;active.text=text;active.dirty=true
 drawTabs();schedule(active)
}
function schedule(doc){
 clearTimeout(doc.timer)
 doc.timer=setTimeout(()=>{
 if(!tabs.has(doc.id)||!doc.dirty)return
 try{localStorage.setItem('draft:'+doc.id,doc.text)}catch{$('#state').textContent='草稿空间不足，请手动保存'}
 if(doc.path&&localStorage.auto==='yes'&&!doc.conflict&&!doc.saving)save(doc,'auto')
 },1200)
}
function changed(){
 if(loading||!active)return
 clearTimeout(timer);timer=setTimeout(()=>{snapshot();render()},180)
}
function drawTabs(){
 const nav=$('nav');nav.replaceChildren()
 for(const d of tabs.values()){
 const b=document.createElement('button');b.textContent=(d.dirty?'• ':'')+d.name;b.title=d.path||d.name
 b.classList.toggle('active',d===active);b.onclick=()=>select(d)
 const x=document.createElement('span');x.textContent='×';x.onclick=e=>{e.stopPropagation();closeTab(d)}
 b.append(x);nav.append(b)
 }
 const add=document.createElement('button');add.textContent='＋';add.onclick=()=>post('new');nav.append(add)
 $('#title').textContent=active.name
 $('#state').textContent=active.conflict?'外部已修改':active.dirty?'未保存':''
}
function select(doc){
 snapshot();if(active)remember();if(!$("#search").hidden)$("#search").hidden=true;clearTimeout(timer);images.clear();selection="";active=doc;loading=true
 raw.hidden=!doc.raw;document.body.classList.toggle('raw',doc.raw);$('#source').classList.toggle('active',doc.raw)
 $('#mode').textContent=doc.raw?'Markdown 源码':'即时渲染'
 if(doc.raw)raw.value=doc.text
 else editor.setValue(doc.text,true)
 baseline=value();loading=false;render();drawTabs();requestAnimationFrame(()=>{if(active===doc)scroller().scrollTop=doc.scroll??Number(localStorage['pos:'+doc.path]||0)})
 $('nav .active')?.scrollIntoView({block:'nearest',inline:'nearest'})
}
function toggle(){snapshot();active.raw=!active.raw;select(active);if(active.raw)raw.focus()}
function save(doc,cmd){
 if(doc.saving)return
 doc.saving={text:doc.text};post(cmd,doc.text,doc.id)
}
function closeTab(d){
 snapshot()
 if(d.saving){d.close=true;return}
 if(d.dirty){
 if(confirm('保存「'+d.name+'」的修改吗？')){d.close=true;save(d,'save');return}
 if(!confirm('放弃未保存的修改？')){quitting=false;return}
 }
 clearTimeout(d.timer);localStorage.removeItem('draft:'+d.id);tabs.delete(d.id);post('drop','',d.id)
 if(active===d){active=null;if(tabs.size)select([...tabs.values()].pop())}
 if(quitting)exitAll()
 else if(!active)post('new')
 else drawTabs()
}
function exitAll(){
 snapshot();quitting=true
 const d=[...tabs.values()].find(d=>d.dirty||d.saving)
 if(d)closeTab(d);else post('exit')
}
function send(cmd){
 if(cmd==='ready'){post(cmd);return}
 snapshot()
 if(cmd==='save'||cmd==='as')save(active,cmd)
 else post(cmd)
}
function receive(d){
 if(d==='exit'){exitAll();return}
 if(extras(d))return
 const doc=tabs.get(d.id)
 if(d.type==='select'){if(doc&&doc!==active)select(doc);return}
 if(d.type==='cancel'||d.type==='conflict'){
 doc.saving=null;doc.close=false;doc.conflict=true;quitting=false;drawTabs();return
 }
 if(d.recent){
 const list=$('#recent');list.replaceChildren()
 for(const path of d.recent){
 const b=document.createElement('button');b.title=path
 const span=document.createElement('span');span.textContent=path.split(String.fromCharCode(92)).pop();b.append(span)
 b.onclick=()=>post('recent',path);list.append(b)
 }}
 if(d.type==='saved'){
 snapshot();doc.name=d.name;doc.path=d.path;doc.dirty=doc.text!==doc.saving.text;doc.saving=null;doc.conflict=false
 if(!doc.dirty)localStorage.removeItem('draft:'+doc.id)
 else schedule(doc)
 drawTabs();if(doc.close){doc.close=false;closeTab(doc)}return
 }
 const item={id:d.id,name:d.type==='welcome'?'桃笺':d.path?d.name:'未命名 '+(++serial),path:d.path,text:d.type==='welcome'?welcome:d.value,dirty:d.type==='restore',raw:d.value.length>120000}
 tabs.set(d.id,item);select(item)
 if(item.dirty){
 const old=restoring.shift()
 try{localStorage.setItem('draft:'+item.id,item.text);if(old)localStorage.removeItem(old)}catch{}
 schedule(item)
 }
 if(!window.recovered){
 window.recovered=true
 for(const key of Object.keys(localStorage).filter(k=>k.startsWith('draft:'))){
 if(confirm('发现上次未保存的草稿，恢复到新标签？')){restoring.push(key);post('restore',localStorage[key])}
 }}
}
function autoLabel(){$('#auto').textContent='自动保存 '+(localStorage.auto==='yes'?'开':'关')}
$('#auto').onclick=()=>{localStorage.auto=localStorage.auto==='yes'?'no':'yes';autoLabel();for(const d of tabs.values())if(d.dirty)schedule(d)}
autoLabel()
function render(){
 pictures()
 const t=value()
 $('#count').textContent=t.replace(/\s/g,'').length+' 字符'
 const outline=$('#outline');outline.replaceChildren()
 let fence=false,n=0
 for(const m of t.matchAll(/^(?:`{3,}|~~~|(#{1,6}) +(.+))/gm)){
 if(!m[1]){fence=!fence;continue}
 if(fence)continue
 if(n>=350)break
 const b=document.createElement('button'),i=n++
 b.style.paddingLeft=(8+(m[1].length-1)*14)+'px'
 const span=document.createElement('span');span.textContent=m[2];b.append(span)
 b.onclick=()=>{
 if(raw.hidden)document.querySelectorAll('.vditor-ir .vditor-reset :is(h1,h2,h3,h4,h5,h6)')[i]?.scrollIntoView({behavior:'smooth'})
 else{raw.focus();raw.setSelectionRange(m.index,m.index);raw.scrollTop=t.slice(0,m.index).split('\n').length*33*scale/100-40}
 }
 outline.append(b)
 }
}
bridge?.addEventListener('message',e=>receive(e.data))
const editor=new Vditor('editor',{mode:'ir',cdn:location.origin,lang:'zh_CN',cache:{enable:false},height:'100%',counter:{enable:false},outline:{enable:false},placeholder:'写下你的想法…',toolbar:['undo','redo','|','headings','bold','italic','strike','|','list','ordered-list','check','quote','|','link','table','inline-code','code','line'],toolbarConfig:{pin:true},preview:{markdown:{sanitize:true},math:{engine:'KaTeX'}},after(){if(bridge)send('ready');else receive({type:'welcome',recent:[]})},input(t){if(raw.hidden)changed()}})
raw.oninput=changed
for(const id of ['new','open','save','as','print'])$('#'+id).onclick=()=>{if(id==='print'&&!raw.hidden)toggle();send(id)}
$('#source').onclick=toggle
$('#side').onclick=()=>document.body.classList.toggle('fold')
$('#focus').onclick=()=>document.body.classList.toggle('focus')
for(const [id,step] of [['plus',10],['minus',-10]])$('#'+id).onclick=()=>{scale=Math.min(180,Math.max(70,scale+step));$('#zoom').textContent=scale+'%';document.body.style.setProperty('--size',17*scale/100+'px')}
window.addEventListener('keydown',e=>{
 if(e.target.closest('#assistant'))return;const k=e.key.toLowerCase();if(e.ctrlKey&&k==='w'){e.preventDefault();closeTab(active);return}
 const cmd=e.ctrlKey?({s:e.shiftKey?'as':'save',o:'open',n:'new','/':'source',p:'print'})[k]:k==='f8'||(k==='escape'&&document.body.classList.contains('focus'))?'focus':null
 if(cmd){e.preventDefault();e.stopPropagation();$('#'+cmd).click()}
},true)






const scroller=()=>raw.hidden?$('.vditor-ir'):raw
function remember(){
 active.scroll=scroller().scrollTop
 if(active.path)localStorage['pos:'+active.path]=active.scroll
}
document.addEventListener('scroll',e=>{if(active&&e.target===scroller())remember()},true)
const branches=new Map()
$('#folder').onclick=()=>post('folder')
function extras(d){
 if(d.type==='root'){
 branches.clear();$('#tree').replaceChildren();branches.set(d.dir,$('#tree'));return true
 }
 if(d.type==='tree'){
 const parent=branches.get(d.dir);if(!parent)return true
 parent.replaceChildren()
 for(const path of [...d.kids,...d.files]){
 const dir=d.kids.includes(path),b=document.createElement('button')
 b.textContent=(dir?'▸ ':'')+path.split(String.fromCharCode(92)).pop();b.title=path;parent.append(b)
 if(dir){
 const children=document.createElement('div');children.hidden=true;parent.append(children);branches.set(path,children)
 b.onclick=()=>{children.hidden=!children.hidden;if(!children.hidden)post('browse',path)}
 }else b.onclick=()=>post('entry',path)
 }return true
 }
 if(d.type==='picture'){
 if(active?.id===d.id)images.set(d.value,d.src)
 if(active?.id===d.id)for(const img of document.querySelectorAll('.vditor-ir img'))if(img.getAttribute('src')===d.src)img.src=d.value
 return true
 }
 if(d.type==='image'){
 const mark='![图片]('+d.value+')'
 if(active?.id!==d.id){const dest=tabs.get(d.id);if(dest){dest.text+='\n'+mark;dest.dirty=true;schedule(dest);drawTabs()}}
 else if(raw.hidden){editor.insertValue(mark,true);changed()}
 else{raw.setRangeText(mark,raw.selectionStart,raw.selectionEnd,'end');changed()}
 return true
 }
 return extraFeatures(d)
}
function extraFeatures(d){
 if(d.type==='notice'){$('#state').textContent=d.value;return true}
 return aiEvents(d)
}
function aiEvents(d){
 if(d.type==='matches'){$('#context').value=d.value;return true}
 if(d.type==='reply'){$('#reply').textContent=d.value;$('#ask').disabled=false;return true}
 return false
}
let selection=''
document.addEventListener('selectionchange',()=>{
 if(document.activeElement===raw){if(raw.selectionEnd!==raw.selectionStart)selection=raw.value.slice(raw.selectionStart,raw.selectionEnd)}
 else if($('#editor').contains(window.getSelection().anchorNode)&&window.getSelection().toString())selection=window.getSelection().toString()
})
$('#ai').onclick=()=>$('#assistant').hidden=!$('#assistant').hidden
$('#hideAI').onclick=()=>$('#assistant').hidden=true
$('#selection').onclick=()=>$('#context').value=selection
$('#whole').onclick=()=>{snapshot();$('#context').value=active.text}
$('#empty').onclick=()=>{$('#context').value='';$('#reply').textContent='';$('#question').value=''}
$('#lookup').onclick=()=>{if($('#term').value.trim())post('lookup',$('#term').value.trim())}
$('#copyReply').onclick=()=>navigator.clipboard.writeText($('#reply').textContent)
$('#ask').onclick=()=>{
 const url=$('#url').value.trim(),model=$('#model').value.trim()
 if(!url||!model){$('#reply').textContent='请先填写完整接口地址和模型名称';return}
 $('#ask').disabled=true;$('#reply').textContent='正在请求…'
 bridge.postMessage({cmd:'ask',id:active.id,url,model,key:$('#key').value.trim(),text:[$('#action').value,$('#question').value,$('#context').value].join(String.fromCharCode(10))})
}
$('#export').onclick=()=>$('#formats').hidden=!$('#formats').hidden
for(const b of document.querySelectorAll('#formats button'))b.onclick=()=>{
 $('#formats').hidden=true;snapshot()
 const format=b.textContent==='Word'?'docx':b.textContent.toLowerCase()
 if(format==='pdf'&&!raw.hidden)toggle()
 const d=active
 setTimeout(()=>{if(active===d)post(format,d.text)},format==='pdf'?500:0)
}
document.addEventListener('click',e=>{if(!e.target.closest('#formats,#export'))$('#formats').hidden=true})

function pictures(){
 if(!active?.path||!raw.hidden)return
 for(const img of document.querySelectorAll('.vditor-ir img')){
 const src=img.getAttribute('src')
 if(src&&!src.includes(':')&&!src.startsWith('/'))post('preview',src)
 }
}
document.addEventListener('paste',e=>{
 if(!e.target.closest('#editor,main textarea')||!active)return
 const pic=[...e.clipboardData.files].find(f=>f.type==='image/png')
 if(!pic)return
 e.preventDefault();e.stopImmediatePropagation()
 if(!active.path){alert('请先保存文档，再粘贴图片');return}
 const id=active.id,r=new FileReader();r.onload=()=>post('image',r.result.split(',')[1],id);r.readAsDataURL(pic)
},true)
let wasRich
$('#find').onclick=()=>{
 if($('#search').hidden){wasRich=raw.hidden;if(wasRich)toggle()}
 $('#search').hidden=false;$('#query').focus();$('#query').select()
}
$('#end').onclick=()=>{$('#search').hidden=true;if(wasRich&&!raw.hidden)toggle()}
$('#next').onclick=()=>{
 const q=$('#query').value;if(!q)return
 const t=raw.value;let at=t.indexOf(q,raw.selectionEnd);if(at<0)at=t.indexOf(q)
 if(at<0){$('#query').setCustomValidity('无匹配');$('#query').reportValidity();return}
 raw.focus();raw.setSelectionRange(at,at+q.length);raw.scrollTop=(t.slice(0,at).split('\n').length-1)*33*scale/100
}
$('#query').oninput=()=>$('#query').setCustomValidity('')
$('#query').onkeydown=e=>{if(e.key==='Enter')$('#next').click()}
$('#replace').onclick=()=>{
 const q=$('#query').value
 if(q&&raw.value.slice(raw.selectionStart,raw.selectionEnd)===q){raw.setRangeText($('#replacement').value,raw.selectionStart,raw.selectionEnd,'end');changed()}
 $('#next').click()
}
$('#all').onclick=()=>{const q=$('#query').value;if(q&&confirm('替换当前文档的全部匹配项？')){raw.value=raw.value.split(q).join($('#replacement').value);changed()}}
window.addEventListener('keydown',e=>{if(e.ctrlKey&&['f','h'].includes(e.key.toLowerCase())){e.preventDefault();$('#find').click()}if(e.key==='Escape'&&!$('#search').hidden)$('#end').click()},true)
