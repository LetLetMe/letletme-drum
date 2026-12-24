// No browser dependencies. Execute the actual static scripts against a minimal DOM
// for routing, notation and keyboard checks. No media playback is simulated.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const path=require('node:path')
const read=file=>fs.readFileSync(path.resolve(__dirname,'..',file),'utf8')
const home=read('index.html')
function context(width) {
  const elements=new Map(),listeners={}
  const element=id=>{
    if(!elements.has(id)) elements.set(id,{
      id,clientWidth:width,children:[],innerHTML:'',
      get ownerSVGElement(){return element('svg')},
      querySelector(q){return q==='iframe'?this.children.at(-1):element(q)},
      querySelectorAll(q){return q==='.score'?Array.from(this.innerHTML.matchAll(/class="score"/g),(_,i)=>element('score'+i)):[]},
      append(...args){for(const arg of args){if(typeof arg==='object') arg.remove=()=>this.children.splice(this.children.indexOf(arg),1);this.children.push(arg)}},
      setAttribute(){},classList:{add(){},remove(){},toggle(){}}
    })
    return elements.get(id)
  }
  const addEventListener=(type,fn)=>{listeners[type]=fn}
  const globals={
    location:{hash:''},document:{getElementById:element,querySelector:element,querySelectorAll:()=>[],
      createElement:()=>element(Symbol()),addEventListener},listeners,
    addEventListener,requestAnimationFrame(){},matchMedia:q=>({matches:q.includes('max-width')&&width<800,addEventListener(){}}),
    ResizeObserver:class {observe(){}}
  }
  globals.window=globals
  return vm.createContext(globals)
}
const scripts=html=>[...html.matchAll(/<script(?: src="([^"]+)")?>([\s\S]*?)<\/script>/g)].map(([,src,code])=>src?read(src.split('?')[0]):code)
const songs={chuanqi:11,yongqing:9,jieyue:18,tianheihei:14,duo:18,jiuzhangji:29,geiwoyigeliyouwangji:15}
for (const width of [320,390,834,1194,1440]) {
  const h=context(width)
  vm.runInContext(scripts(home)[0],h)
  const player=h.document.querySelector('#player')
  for (const [key,bars] of Object.entries(songs)) {
    assert.ok(home.includes('href="#'+key+'"'))
    h.location.hash='#'+key
    h.listeners.hashchange()
    const url=player.children[0].src
    assert.equal(url.split('?')[0],'./'+key+'.html')
    const song=read(url.split('?')[0])
    const page=context(width)
    vm.runInContext(scripts(song)[0],page,{filename:key})
    const score=page.document.getElementById('score').innerHTML
    assert.equal((score.match(/class="measure"/g)||[]).length,bars)
    assert.ok(!score.includes('NaN'))
    h.location.hash='#library'
    h.listeners.hashchange()
    assert.ok(player.hidden&&!player.children.length)
  }
  assert.ok(home.includes('href="./fills.html"'))
  const app=context(width), html=read('fills.html')
  assert.ok(html.includes('href="./index.html"'))
  assert.ok(!/https?:|<audio|AudioContext|fetch\(|localStorage/.test(html+scripts(html).join('')))
  for(const script of scripts(html)) vm.runInContext(script,app)
  const el=app.document.querySelector
  const svg=()=>el('#sheet').querySelectorAll('.score').map(e=>e.innerHTML)
  const first=svg()
  assert.equal(first.length,10)
  assert.ok(first.filter(s=>s.includes('class="unison"')).length>=8)
  assert.equal(first.filter(s=>s.includes('class="group-band"')).length,2)
  el('#shuffle').onclick()
  const second=svg()
  assert.notDeepEqual(first,second)
  const space={code:'Space',target:{},preventDefault(){}}
  app.listeners.keydown(space)
  const third=svg()
  assert.notDeepEqual(third,second)
  app.listeners.keydown({...space,repeat:true})
  assert.deepEqual(svg(),third)
  app.listeners.beforeprint()
  assert.ok(svg().every(s=>(s.match(/<svg /g)||[]).length===1))
  app.listeners.afterprint()
  assert.deepEqual(svg(),third)
  console.log(width,'OK')
}
