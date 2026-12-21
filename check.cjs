const {chromium}=require('playwright-core'),path=require('path')
;(async()=>{
const b=await chromium.launch({channel:'msedge'}),p=await b.newPage()
try{
p.on('pageerror',e=>console.log(e.message))
await p.addInitScript(()=>{window.messages=[];window.chrome.webview={postMessage:m=>messages.push(m),addEventListener:()=>{}}})
await p.route('https://peach.invalid/**',r=>r.fulfill({path:path.join('ui',new URL(r.request().url()).pathname)}))
await p.goto('https://peach.invalid/index.html')
await p.waitForFunction(()=>messages.length,null,{timeout:4000})
console.log(await p.evaluate(()=>{
receive({type:'load',id:'1',path:'a.md',name:'a.md',value:'# 甲'})
toggle();raw.value='修改甲';snapshot()
receive({type:'load',id:'2',path:'b.md',name:'b.md',value:'乙'})
select(tabs.get('1'));send('save')
return [raw.value,messages.at(-1),tabs.size]
}))
await p.waitForTimeout(1500)
console.log(await p.evaluate(()=>[localStorage['draft:1'],document.querySelector('nav').innerText]))
await p.evaluate(()=>receive({type:'load',id:'3',name:'c',path:'c.md',value:'# 测试\n\n$E=mc^2$\n\n\x60\x60\x60mermaid\ngraph TD\nA-->B\n\x60\x60\x60\n\n\x60\x60\x60python\nprint(42)\n\x60\x60\x60'}))
await p.waitForTimeout(1200)
console.log(await p.evaluate(()=>['.katex','.vditor-ir svg','.hljs','.vditor-copy'].map(s=>document.querySelectorAll(s).length)))
console.log(await p.evaluate(()=>{select(tabs.get('2'));$('#find').click();$('#query').value='乙';$('#replacement').value='丙';$('#next').click();$('#replace').click();return raw.value}))
}finally{await b.close()}
})()
