const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm')
const T=require('../fills/training.js'), F=require('../fills/generator.js')
const S=require('../fills/stickings.js'), Score=require('../fills/score.js')
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8')
for(const entry of ['index.html','combine.html','groups.html','fills.html']){
  const html=read(entry)
  for(const target of ['combine.html','groups.html','fills.html']){
    if(target!==entry)assert.ok(html.includes('href="./'+target+'"'))
  }
  if(entry==='index.html')continue
  for(const [,file] of html.matchAll(/(?:href|src)="\.\/([^"?]+)/g))assert.ok(read(file))
  for(const [,src,inline] of html.matchAll(/<script(?: src="([^"]+)")?>([\s\S]*?)<\/script>/g)){
    const script=src?read(src.split('?')[0]):inline
    new vm.Script(script)
    assert.ok(!/AudioContext|fetch\(|localStorage|https?:/.test(script))
  }
}
let seed=18321
const rng=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32
let splits=0,studies=0,combinations=0,variations=0,landings=0,delayed=0,swaps=0
function verify(f,extra=null,width=300){
  assert.equal(f.events.length>0,true)
  let time=0
  for(const e of f.events.concat(extra||[])){
    assert.equal(e.tick,time)
    assert.equal(e.duration*e.n,96)
    assert.equal(new Set(e.hits.map(h=>h.limb)).size,e.hits.length)
    assert.equal(new Set(e.hits.map(h=>h.key)).size,e.hits.length)
    time+=e.duration
  }
  assert.equal(time,(f.length+(extra?1:0))*96)
  const svg=Score.systems(f,width,false,extra)
  assert.doesNotMatch(svg,/NaN|undefined/)
  assert.equal([...svg.matchAll(/data-duration="(\d+)"/g)].reduce((t,m)=>t+Number(m[1]),0),time)
  assert.deepEqual([...svg.matchAll(/data-kit="(.)"/g)].map(m=>m[1]),f.events.concat(extra||[]).flatMap(e=>e.hits.map(h=>h.key)))
  if(f.group)assert.deepEqual([...svg.matchAll(/>(\d)格<\/text>/g)].map(m=>m[1]).join(''),f.group)
  assert.equal((svg.match(/class="landing"/g)||[]).length,extra?1:0)
  assert.equal((svg.match(/data-tuplet="6"/g)||[]).length,f.words.filter(w=>w.length===6).length)
  if(extra) assert.equal((Score.systems(f,900,true,extra).match(/<svg /g)||[]).length,1)
}
for(const code of Object.values(S.patterns).flat()){
  const tokens=S.tokens(code)
  // Exercise every valid accent placement, including the wrap back from the last cell.
  for(let a=0;a<tokens.length;a++){
    const plain=T.study(code,4,a,0),g=T.study(code,4,a,T.splitVoice)
    if(!plain){assert.equal(g,null);continue}
    assert.ok(g,code+' '+a)
    assert.equal(g.splitCount,g.repeats)
    assert.equal(g.length,plain.length)
    assert.equal(g.group,plain.group)
    assert.ok(T.safe(g.events.filter(e=>e.hits.length)))
    for(const e of plain.events){
      const pair=g.events.filter(p=>p.tick>=e.tick&&p.tick<e.tick+24)
      if(!e.accent){assert.deepEqual(pair,[e]);continue}
      assert.deepEqual(pair.map(p=>[p.tick,p.duration,p.accent]),[[e.tick,12,true],[e.tick+12,12,false]])
      assert.deepEqual(pair[0].hits,e.hits)
      assert.equal(pair[1].hits.length,1)
      assert.match(pair[1].hits[0].limb,/^[LR]$/)
    }
    for(const width of [290,900]){
      const svg=Score.systems(g,width,width===900)
      assert.equal((svg.match(/data-beams="3"/g)||[]).length,2*g.repeats)
      assert.equal((svg.match(/class="accent"/g)||[]).length,g.repeats)
      assert.equal((svg.match(/ 37L[^"]+ 37"/g)||[]).length,g.repeats)
      assert.doesNotMatch(svg,/data-tuplet/)
    }
    verify(g)
    splits++
  }
  for(const division of [4,6,8]){
    let state={division,voice:0,accent:0}
    for(let v=0;v<T.voices.length;v++){
      const f=T.study(code,division,state.accent,state.voice)
      assert.ok(f,code)
      verify(f,null,[250,340,670,932,300,390][v])
      assert.equal(f.events.filter(e=>e.accent).length,f.repeats)
      const played=f.events.filter(e=>e.hits.length)
      assert.ok(T.safe(played))
      assert.deepEqual(played.filter(e=>e.tick%(96/division)===0).map(e=>e.label||e.hits.map(h=>h.limb).join('')),Array(f.repeats).fill(tokens).flat().map(s=>s.replace(/[()]/g,'')))
      for(const key of ['voice','accent','division']){
        const next=T.nextStudy(code,state,key)
        assert.ok(next,code+' '+key)
        assert.notEqual(next[key],state[key])
        for(const other of Object.keys(state))if(other!==key){
          const resetsVoice=key==='division'&&other==='voice'&&state.voice===T.splitVoice
          assert.equal(next[other],resetsVoice?0:state[other])
        }
      }
      state=T.nextStudy(code,T.nextStudy(code,state,'voice'),'accent')
      studies++
    }
  }
}
for(const [beats,forms] of Object.entries(T.forms))for(const form of forms){
  for(let round=0;round<32;round++){
    const original=T.combine(form,[],rng)
    const f=T.build(original)
    assert.ok(T.safe(f.events))
    assert.equal(f.length,+beats)
    assert.equal(f.group,form)
    assert.equal(f.start,5-beats)
    verify(f)
    for(const [i,p] of original.entries()){
      const available=T.choices(original,i)
      assert.ok(available.includes(p.code))
      for(const code of T.library[T.size(p)]){
        const edited=original.map((q,j)=>i===j?T.block(code):q)
        assert.equal(T.safe(T.build(edited).events),available.includes(code),form+code)
      }
    }
    let changed=original
    const visited=new Set()
    for(let v=0;v<T.voices.length;v++){
      changed=T.revoice(changed)
      const voiced=T.build(changed)
      assert.ok(T.safe(voiced.events))
      const indices=changed.flatMap((p,i)=>p.voice===T.splitVoice?[i]:[])
      assert.equal(voiced.splitCount||0,indices.length)
      indices.forEach(i=>visited.add(i))
      verify(voiced)
    }
    assert.equal(visited.size,original.length)
    const locked=round%form.length
    const parts=T.pause(T.revoice(original),rng)
    parts[locked].locked=true
    const before=JSON.stringify(parts)
    for(const after of [T.combine(form,parts,rng),T.pause(parts,rng),T.revoice(parts)]){
      if(!after)continue
      assert.deepEqual(after[locked],parts[locked])
      const g=T.build(after)
      assert.ok(T.safe(g.events))
      assert.equal(g.events.filter(e=>e.accent).length,form.length)
      verify(g)
    }
    assert.equal(JSON.stringify(parts),before)
    assert.equal(T.combine(form,parts.map(p=>({...p,locked:true})),rng),null)
    combinations++
  }
}
let previous=[]
for(let run=0;run<60;run++){
  const rows=T.batch(rng,previous)
  assert.equal(new Set(rows.map(F.rhythm)).size,10)
  assert.ok(rows.filter(f=>f.events.some(e=>e.hits.length>1)).length>=8)
  assert.ok(rows.filter(f=>f.events.some(e=>!e.hits.length)).length>=6)
  assert.equal(rows.filter(f=>f.group).length,2)
  for(const [index,f] of rows.entries()){
    assert.equal(F.validate(f),null)
    const copy=JSON.stringify(f)
    const variation=T.variation(f,rng)
    assert.ok(variation,f.source)
    assert.equal(F.validate(variation),null)
    assert.notDeepEqual(variation.events,f.events)
    assert.ok(T.awkward(variation)<=T.awkward(f))
    const skeleton=x=>x.events.map(e=>[e.tick,e.duration,e.accent,e.hits.length,e.hits.some(h=>h.key==='K')])
    assert.deepEqual(skeleton(f),skeleton(variation))
    assert.equal(JSON.stringify(f),copy)
    variations++
    const tail=T.landing(f)
    const hit=tail.at(-1)
    for(const h of hit.hits)assert.ok(!f.events.some(e=>hit.tick-e.tick<=(h.limb==='K'?24:32)&&e.hits.some(p=>p.limb===h.limb)))
    if(tail.length===2)delayed++
    verify(f,tail,[245,356,654,950][run%4])
    landings++
    if(run<8){
      const fresh=T.replace(rows,index,rng)
      assert.ok(fresh)
      assert.equal(fresh.type,f.type)
      assert.equal(fresh.longGroup,f.longGroup)
      assert.ok(!rows.map(F.rhythm).includes(F.rhythm(fresh)))
      assert.equal(F.validate(fresh),null)
      swaps++
    }
  }
  previous=rows
}
assert.ok(delayed>0&&delayed<landings)
console.log({splits,studies,combinations,variations,swaps,landings,delayed})
