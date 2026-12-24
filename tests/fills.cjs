const assert=require('node:assert/strict')
const book=require('../fills/phrases.js')
const F=require('../fills/generator.js')
const Score=require('../fills/score.js')
let seed=73291
const random=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32
const lengths={},types={},modes={},signatures=new Set(),full=new Set(),sources=new Set()
function count(map,k){map[k]=(map[k]||0)+1}
const bases=book.phrases.map(p=>F.arrange(p,0,random))
assert.ok(new Set(bases.map(F.rhythm)).size>=60)
for(const f of bases) assert.equal(F.validate(f),null,f.source)
function checkRender(f,width,print) {
  const svg=Score.systems(f,width,print)
  const glyphs=[...svg.matchAll(/data-tick="(\d+)" data-duration="(\d+)" data-beams="(\d+)">(<g class="rest">)?/g)]
  let time=0
  for (const [,start,duration,beams,rest] of glyphs) {
    const event=f.events.find(e=>e.tick===time)
    assert.equal(+start,time)
    assert.equal(!!rest,!event.hits.length)
    if(!rest) assert.equal(+duration,event.duration)
    else assert.ok(f.events.filter(e=>e.tick>=time&&e.tick<time+(+duration)).every(e=>!e.hits.length))
    assert.equal(+beams,Math.floor(Math.log2(96/(+duration))))
    time+=+duration
  }
  assert.equal(time,96*f.length)
  assert.deepEqual([...svg.matchAll(/data-kit="(.)"/g)].map(m=>m[1]),f.events.flatMap(e=>e.hits.map(h=>h.key)))
  assert.deepEqual([...svg.matchAll(/class="limb"[^>]*>(.*?)</g)].map(m=>m[1]),f.events.filter(e=>e.hits.length).map(e=>e.hits.map(h=>h.limb).join('')))
  assert.deepEqual([...svg.matchAll(/data-tuplet="(.)"/g)].map(m=>+m[1]),f.words.map(w=>w.length).filter(n=>n===3||n===6))
  assert.equal((svg.match(/class="accent"/g)||[]).length,f.events.filter(e=>e.accent).length)
  assert.equal((svg.match(/class="unison"/g)||[]).length,f.events.filter(e=>e.hits.length>1).length)
  const labels=[...svg.matchAll(/class="span-label"[^>]*>(\d+)格</g)].map(m=>m[1]).join('')
  assert.equal(labels,f.group||'')
  assert.ok(!/undefined|NaN|右右/.test(svg+F.describe(f).join('')))
  if(print)assert.equal((svg.match(/<svg/g)||[]).length,1)
}
let previous=[],repeats=0,minSpace=10
const batches=120,hatHands=new Set(),overlays=new Set()
const minimum={unison:10,kick:10,hands:10,triple:10,hat:10}
const keysOf=e=>e.hits.map(h=>h.key).join('')
function checkCoordination(batch) {
  const checks={
    unison:e=>e.hits.length>1,
    kick:e=>e.hits.length>1 && keysOf(e).includes('K'),
    hands:e=>e.hits.filter(h=>h.key!=='K').length===2,
    triple:e=>e.hits.length===3,
    hat:e=>keysOf(e)==='HK'
  }
  for(const [name,test] of Object.entries(checks))
    minimum[name]=Math.min(minimum[name],batch.filter(f=>f.events.some(test)).length)
  const grouped=batch.filter(f=>f.group)
  assert.deepEqual(grouped.map(f=>f.length),[2,4])
  for(const f of grouped) {
    let slot=0
    for(const n of f.group) {
      const part=f.events.slice(slot,slot+Number(n))
      assert.ok(part[0].hits.length && part[0].accent)
      assert.ok(part.slice(1).every(e=>!e.accent))
      slot+=Number(n)
    }
    assert.equal(slot*24,f.length*96)
    if(f.longGroup) {
      assert.ok(f.events.some(e=>!e.hits.length))
      assert.ok(f.events.some(e=>checks.hat(e)&&!e.accent))
    }
  }
  const feet=batch[3].events
  const i=feet.findIndex((e,i)=>e.duration<=24&&keysOf(e).includes('K')&&feet[i+1]&&keysOf(feet[i+1]).includes('K'))
  assert.ok(i>=0)
  const pair=feet.slice(i,i+2)
  assert.ok(pair.some(checks.hat))
  overlays.add(pair.map(e=>Number(checks.hat(e))).join(''))
  for(const e of pair.filter(checks.hat)) hatHands.add(e.hits[0].limb)
}
for(let i=0;i<batches;i++) {
  const batch=F.generate(random,previous)
  assert.equal(batch.length,10)
  checkCoordination(batch)
  const keys=batch.map(F.rhythm)
  assert.equal(new Set(keys).size,10)
  repeats+=keys.filter(k=>previous.some(f=>F.rhythm(f)===k)).length
  minSpace=Math.min(minSpace,batch.filter(f=>f.events.some(e=>!e.hits.length)).length)
  assert.ok(minSpace>=6)
  for(const [idx,f] of batch.entries()) {
    assert.equal(f.type,idx+1)
    assert.equal(F.validate(f),null)
    assert.ok(f.score>=0&&f.score<=100)
    assert.equal(f.events.reduce((t,e)=>t+e.duration,0),f.length*96)
    const last={}
    for (const [i,e] of f.events.entries()) {
      for(const {limb,key} of e.hits) {
        const prev=last[limb]
        const dt=prev?e.tick-prev.tick:Infinity
        if(limb!=='K' && dt<=16) assert.equal(key,prev.key)
        if(dt<=24) assert.ok(prev.dt>24)
        last[limb]={tick:e.tick,dt,key}
      }
      assert.equal(e.tick,i?f.events[i-1].tick+f.events[i-1].duration:0)
      assert.equal(e.hits.length,new Set(e.hits.map(h=>h.limb)).size)
      assert.ok(e.hits.every(h=>(h.limb==='K')===(h.key==='K')))
    }
    checkRender(f,[273,343,700,960][i%4],i%5===0)
    count(lengths,f.length);count(types,f.title);count(modes,f.mode)
    signatures.add(F.rhythm(f));full.add(JSON.stringify(f.events));sources.add(f.source)
  }
  previous=batch
}
console.log({minimum,hatHands,overlays,lengths,types,modes,base:book.phrases.length,selected:sources.size,uniqueRhythms:signatures.size,uniqueScores:full.size,adjacentRepeats:repeats,minSpace})
assert.equal(repeats,0)
for(const form of book.grouped) assert.ok(sources.has(form.id),form.id)
assert.ok(minimum.unison>=8 && minimum.kick>=5 && minimum.hands>=4 && minimum.triple>=1 && minimum.hat>=2)
assert.deepEqual(hatHands,new Set(['L','R']))
assert.deepEqual(overlays,new Set(['10','01','11']))
assert.deepEqual(Object.values(types),Array(10).fill(batches))
assert.ok(lengths[1]+lengths[4]===4*batches && lengths[2]===5*batches && lengths[3]===batches)
for(const value of [0,.25,.5,.75,.9999]) assert.equal(F.generate(()=>value).length,10)
// Mutate a known good phrase to prove invalid data cannot pass selection.
function rejects(change,reason) {
  const bad=structuredClone(bases.find(f=>f.source==='2-1'))
  change(bad.events)
  assert.equal(F.validate(bad),reason)
}
rejects(e=>e[1].tick--,'时值')
rejects(e=>e[0].hits.push({limb:'R',key:'T'}),'肢体冲突')
rejects(e=>e[0].hits[0].key='K','肢体冲突')
rejects(e=>e[2].hits[0].key='F','快速移鼓')
rejects(e=>e.slice(0,3).forEach(p=>p.hits=[{limb:'K',key:'K'}]),'连续底鼓')
rejects(e=>e[0].ghost=true,'弱音')
rejects(e=>e[4].accent=true,'空拍标记')

const group=structuredClone(bases.find(f=>f.source==='3-1'))
group.events[0].hits.reverse()
assert.equal(F.validate(group),'双手交叉')
group.events[0].hits.reverse()
group.events[0].accent=false
assert.equal(F.validate(group),'重音分组')
rejects(e=>e.slice(0,3).forEach(p=>p.hits=[{limb:'R',key:'S'}]),'同手连击')
