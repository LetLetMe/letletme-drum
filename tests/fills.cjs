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
  assert.ok(!/undefined|NaN/.test(svg))
  if(print)assert.equal((svg.match(/<svg/g)||[]).length,1)
}
let previous=[],repeats=0,minSpace=10
for(let i=0;i<1000;i++) {
  const batch=F.generate(random,previous)
  assert.equal(batch.length,10)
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
    for (const [i,e] of f.events.entries()) {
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
console.log({lengths,types,modes,base:book.phrases.length,selected:sources.size,uniqueRhythms:signatures.size,uniqueScores:full.size,adjacentRepeats:repeats,minSpace})
assert.equal(repeats,0)
assert.equal(sources.size,book.phrases.length)
assert.deepEqual(Object.values(types),Array(10).fill(1000))
assert.ok(Math.abs(lengths[1]-1500)<100 && lengths[2]===5000 && lengths[3]===1000)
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
