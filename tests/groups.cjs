const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const S=require('../fills/stickings.js')
const Score=require('../fills/score.js')
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8')
for(const entry of ['index.html','fills.html']) assert.ok(read(entry).includes('href="./groups.html"'))
for(const [,file] of read('groups.html').matchAll(/(?:href|src)="([^"?]+)/g)) assert.ok(read(file))
const unique=new Set(),counts={}
const moves={R:'RS',L:'LS',B:'LS+RT',K:'KK','(RK)':'RH+KK','(LK)':'LH+KK'}
for(const size of [3,4,5,6,7,8]){
  const codes=S.patterns[size]
  assert.deepEqual(new Set(codes.map(S.kind)),new Set(['线性','双手齐击','手脚齐击']))
  for(const code of codes){
    const seq=S.tokens(code), f=S.study(code)
    assert.equal(seq.length,size,code)
    assert.equal(seq.join(''),code)
    assert.ok(!unique.has(code))
    unique.add(code)
    counts[S.kind(code)]=(counts[S.kind(code)]||0)+1
    assert.ok(f.repeats>=2 && f.length<=4)
    assert.equal(f.events.length,f.length*4)
    const last={},near={H:-1,S:0,T:1}
    for(const [i,e] of f.events.entries()){
      assert.equal(e.tick,i*24)
      assert.equal(e.duration,24)
      const token=i<size*f.repeats?seq[i%size]:null
      assert.equal(e.hits.map(h=>h.limb+h.key).join('+'),token?moves[token]:'',code)
      assert.equal(e.accent,!!token && i%size===0)
      for(const {limb,key} of e.hits){
        const prev=last[limb]
        if(prev && prev.i===i-1){
          assert.ok(!prev.double,code+' 三连击 '+limb)
          if(limb!=='K') assert.ok(Math.abs(near[key]-near[prev.key])<=1,code)
        }
        last[limb]={i,key,double:prev?.i===i-1}
      }
    }
    for(const w of [249,283,338,744,986]){
      const svg=Score.systems(f,w)
      assert.ok(!/undefined|NaN/.test(svg))
      const labels=[...svg.matchAll(/class="limb"[^>]*>([^<]+)</g)].map(m=>m[1])
      assert.deepEqual(labels,Array(f.repeats).fill(seq).flat().map(t=>t.replace(/[()]/g,'')))
      assert.deepEqual([...svg.matchAll(/data-kit="(.)"/g)].map(m=>m[1]),f.events.flatMap(e=>e.hits.map(h=>h.key)))
      assert.equal((svg.match(/class="accent"/g)||[]).length,f.repeats)
      assert.equal((svg.match(/\d格<\/text>/g)||[]).length,f.repeats)
      assert.equal([...svg.matchAll(/data-duration="(\d+)"/g)].reduce((t,m)=>t+Number(m[1]),0),f.length*96)
    }
  }
}
for(const code of ['RLK','RLKK','BRLK']) assert.ok(unique.has(code))
console.log(unique.size,counts)
