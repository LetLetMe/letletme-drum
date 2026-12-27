// Shared vocabulary and movement checks for the three practice pages.
const Training = ((S,F)=>{
  const forms={2:['332','323','233','53','35','44'],4:['5533','556','664','33334','3436','5353','4444']}
  const library={...S.patterns,2:['RL','LR','RK','LK','KR','KL']}
  const voices=['原位','高桶','32分重音','军鼓与中桶','双桶','中桶与落地桶']
  const splitVoice=voices.indexOf('32分重音')
  const shuffle=(a,rng)=>{
    const list=[...a]
    for(let i=list.length-1;i>0;i--){
      const j=Math.floor(rng()*(i+1))
      ;[list[i],list[j]]=[list[j],list[i]]
    }
    return list
  }
  const block=code=>({code,voice:0,gap:0,locked:false})
  const cache=new Map()
  function strokes(code){
    if(!cache.has(code)) cache.set(code,S.study(code).events.slice(0,S.tokens(code).length))
    return cache.get(code)
  }
  function size(part){return strokes(part.code).length}
  // Map both notes of a rebound together. Never move a hat or kick.
  function voiceHit(h,v,hatHand){
    if(h.key==='H'||h.key==='K'||!v||v===splitVoice) return {...h}
    // Keep the travelling hand near the hat, even at 32nd-note speed.
    if(hatHand)return {limb:h.limb,key:h.limb===hatHand?'S':'T'}
    const pair=['','TM','','SM','TM','MF'][v]
    const right=v===1?h.key==='T':h.limb==='R'
    return {limb:h.limb,key:pair[right?1:0]}
  }
  function build(parts,division=4,accent=0){
    const events=[],duration=96/division
    function add(hits,strong,label){
      const slot=events.length
      events.push({tick:slot*duration,duration,n:division,beat:Math.floor(slot/division),hits,accent:strong,label})
    }
    for(const part of parts){
      const notes=strokes(part.code)
      const hatHand=part.code.match(/\(([RL])K/)?.[1]
      notes.forEach((e,i)=>{
        const rest=i>=notes.length-part.gap
        add(rest?[]:e.hits.map(h=>voiceHit(h,part.voice,hatHand)),!rest&&i===accent,rest?undefined:e.label)
      })
    }
    const used=events.length
    while(events.length%division) add([],false)
    const length=events.length/division
    const f={title:'音组组合',length,start:5-length,group:parts.map(size).join(''),
      words:Array.from({length},(_,i)=>events.slice(i*division,(i+1)*division).map(e=>!e.hits.length?'.':e.accent?'R':'r').join('')),
      events,rest:events.length-used}
    if(division===4&&parts.some(p=>p.voice===splitVoice))return accent32(f,parts)
    return f
  }
  const reach={H:-1,S:0,T:1,M:2,F:3}
  // Check the last-to-first transition too, without relying on trailing padding.
  function safe(events){
    const n=events.length
    for(let i=0;i<n;i++){
      const e=events[i], prev=events[(i+n-1)%n], before=events[(i+n-2)%n]
      for(const h of e.hits){
        const last=prev.hits.find(p=>p.limb===h.limb)
        const earlier=before.hits.find(p=>p.limb===h.limb)
        if(last&&(earlier||last.key!==h.key||e.accent))return false
        const interval=prev.duration+before.duration
        if(earlier && interval<48 && h.limb!=='K' &&
          Math.abs(reach[earlier.key]-reach[h.key])>(interval<=24?1:interval<=32?2:3))return false
      }
    }
    return true
  }
  // One sixteenth becomes a strong 32nd and a quiet reply. The original
  // downstroke (including any simultaneous hits) and all other slots stay put.
  function accent32(f,parts){
    const notes=f.events,cycle=notes.length-f.rest
    let splitCount=0,group=0
    const events=notes.flatMap((e,i)=>{
      if(!e.accent||parts[group++].voice!==splitVoice)return [e]
      const next=notes[(i+1)%cycle],after=notes[(i+2)%cycle]
      const hand=(note,limb)=>note.hits.find(h=>h.limb===limb)
      const replies=[]
      for(const limb of ['R','L']){
        const first=hand(e,limb),second=hand(next,limb)
        // Never turn an existing double into a triple or accent a rebound.
        if(second&&(first||hand(after,limb)||next.accent))continue
        const key=first?.key||second?.key||'S'
        if(!'STMF'.includes(key))continue
        replies.push({limb,key,cost:first?1:second?2:0})
      }
      if(!replies.length)return [e]
      const {limb,key}=replies.sort((a,b)=>a.cost-b.cost)[0]
      splitCount++
      return [{...e,n:8,duration:12},
        {tick:e.tick+12,beat:e.beat,n:8,duration:12,hits:[{limb,key}],accent:false}]
    })
    return {...f,events,splitCount}
  }
  const sound=f=>f.events.map(e=>e.hits.map(h=>h.key).join('')).join('|')
  function study(code,division=4,accent=0,voice=0){
    if(voice===splitVoice&&division!==4)return null
    const part={...block(code),voice}
    const repeats=Math.floor(16/size(part))
    const f=build(Array(repeats).fill(part),division,accent)
    f.title=code
    f.start=1
    f.repeats=repeats
    if(voice===splitVoice&&f.splitCount!==repeats)return null
    // Check the original join too, so the extra stroke cannot hide a bad accent.
    const cycle=f.events.slice(0,size(part)+(f.splitCount?1:0))
    if(f.splitCount&&!safe(cycle.filter(e=>e.tick%24===0).map(e=>({...e,duration:24}))))return null
    return safe(cycle)?f:null
  }
  function nextStudy(code,state,field){
    const ranges={division:[4,6,8],voice:voices.map((_,i)=>i),accent:S.tokens(code).map((_,i)=>i)}
    const list=ranges[field],start=list.indexOf(state[field])
    const render=s=>study(code,s.division,s.accent,s.voice)
    const original=render(state)
    for(let i=1;i<list.length;i++){
      const next={...state,[field]:list[(start+i)%list.length]}
      if(field==='division'&&next.voice===splitVoice)next.voice=0
      const f=render(next)
      if(f && (field!=='voice'||sound(f)!==sound(original)))return next
    }
    return null
  }

  // An accented head cannot follow the same limb on the preceding sixteenth.
  // Check the unmuted joins as well, so removing a gap is always reversible.
  function join(a,b){
    const last=strokes(a.code).at(-1).hits
    return strokes(b.code)[0].hits.every(h=>!last.some(p=>p.limb===h.limb))
  }
  function choices(parts,index){
    const prev=parts.at(index-1), next=parts[(index+1)%parts.length]
    return library[size(parts[index])].filter(code=>join(prev,{code})&&join({code},next))
  }
  function combine(form,existing=[],rng=Math.random){
    const pool=[...form].map((n,i)=>{
      const old=existing[i]
      if(old?.locked)return [old]
      const list=shuffle(library[n].filter(c=>c!==old?.code),rng).map(block)
      if(old)list.push(old)
      return list
    })
    const result=[]
    function choose(i){
      if(i===pool.length)return join(result.at(-1),result[0])&&result.some((p,j)=>p.code!==existing[j]?.code)
      for(const part of pool[i]){
        if(i&&!join(result[i-1],part))continue
        result.push(part)
        if(choose(i+1))return true
        result.pop()
      }
      return false
    }
    return choose(0)?result:null
  }
  function revoice(parts){
    return parts.map((p,index)=>{
      if(p.locked)return p
      const orig=sound(build([p]))
      // Stagger the palette across groups, but let every group visit every voice.
      const order=[0,...voices.slice(1).map((_,i)=>1+(i+index%3)%(voices.length-1))]
      const start=order.indexOf(p.voice)
      for(let i=1;i<order.length;i++){
        const changed={...p,voice:order[(start+i)%order.length]}
        if(sound(build([changed]))!==orig)return changed
      }
      return p
    })
  }
  function pause(parts,rng=Math.random){
    const indices=parts.flatMap((p,i)=>!p.locked&&!p.gap?[i]:[])
    if(!indices.length)return null
    const index=shuffle(indices,rng)[0]
    return parts.map((p,i)=>i!==index?p:{...p,gap:size(p)>=5&&rng()<.45?2:1})
  }

  // Convert a checked combination into the sheet's extended coordination
  // drill. Preserve the selected form and add a foot to a two-hand head.
  function longFill(base,avoid,rng){
    const candidates=[]
    for(let pass=0;pass<32;pass++){
      const parts=combine(base.group,[],rng)
      if(!parts.some(p=>p.code.includes('('))||!parts.some(p=>p.code.startsWith('B')))continue
      // The two hands at B already require a free lead-in. Rest the
      // preceding foot as well before adding the third limb.
      const heads=parts.flatMap((p,i)=>p.code.startsWith('B')?[i]:[])
      const head=shuffle(heads,rng)[0]
      const gap=(head+parts.length-1)%parts.length
      const edited=parts.map((p,i)=>i===gap?{...p,gap:size(p)>=5&&rng()<.5?2:1}:p)
      const f={...base,...build(edited),title:base.title}
      if(avoid.has(F.rhythm(f)))continue
      const anchor=f.events[parts.slice(0,head).reduce((s,p)=>s+size(p),0)]
      anchor.hits.push({limb:'K',key:'K'})
      for(const e of f.events)delete e.label
      if(!safe(f.events)||F.validate(f))continue
      f.score=F.score(f)
      candidates.push(f)
      if(candidates.length===3)break
    }
    return candidates.sort((a,b)=>b.score-a.score)[0]||base
  }
  // The song-style generator also has intentionally displaced accents.
  // Prefer relaxed rebounds while preserving the category and onset pattern.
  function awkward(f){
    let count=0
    for(let i=1;i<f.events.length;i++){
      const e=f.events[i], prev=f.events[i-1]
      if(prev.duration>24)continue
      for(const h of e.hits){
        const last=prev.hits.find(p=>p.limb===h.limb)
        if(last&&(last.key!==h.key||e.accent))count++
      }
    }
    return count
  }
  function batch(rng=Math.random,previous=[],groupType){
    const rows=F.generate(rng,previous,groupType,f=>!awkward(f))
    const i=rows.findIndex(f=>f.longGroup)
    const avoid=new Set([...previous,...rows].map(F.rhythm))
    rows[i]=longFill(rows[i],avoid,rng)
    return rows
  }
  function replace(rows,index,rng=Math.random){
    const avoid=new Set(rows.map(F.rhythm))
    const role=rows.find(f=>f.longGroup).type
    for(let i=0;i<6;i++){
      const next=batch(rng,rows,role)[index]
      if(!avoid.has(F.rhythm(next)))return next
    }
    return null
  }
  // Hold time, accents, sticking and the kick line fixed. Try a new contour
  // for an entire reply first, then a single exposed accent or ending.
  function variation(f,rng=Math.random){
    const difficulty=awkward(f)
    const targets=f.events.filter(e=>!e.ghost&&e.hits.some(h=>'STMF'.includes(h.key)))
    const phrases=[targets.filter(e=>e.beat===f.length-1),targets.filter(e=>e.accent),targets,
      ...targets.slice().reverse().map(e=>[e])]
    for(const notes of phrases){
      if(!notes.length)continue
      for(const map of shuffle(['TTMF','STMM','SSMM','TMFF','STTF','SMTF','TMMF','STMF'],rng)){
        const events=f.events.map(e=>!notes.includes(e)?e:{...e,hits:e.hits.map(h=>{
          const i='STMF'.indexOf(h.key)
          return i<0?h:{...h,key:map[i]}
        })})
        const next={...f,events}
        if(sound(next)===sound(f)||F.validate(next)||awkward(next)>difficulty)continue
        // Don't split a same-surface double that the original kept together.
        if(events.some((e,i)=>i&&e.tick-events[i-1].tick<=24&&e.hits.some((h,j)=>{
          const k=events[i-1].hits.findIndex(p=>p.limb===h.limb)
          return k>=0&&f.events[i-1].hits[k].key===f.events[i].hits[j].key&&events[i-1].hits[k].key!==h.key
        })))continue
        next.score=F.score(next)
        return next
      }
    }
    // A short snare-and-kick cell can have no movable drum. Mirror the
    // whole response, including left/right crashes, without touching time.
    for(const start of [f.length-1,0]){
      const events=f.events.map(e=>e.beat<start||e.hits.length===3?e:{...e,hits:e.hits.map(h=>{
        if(h.limb==='K'||e.hits.filter(x=>x.limb!=='K').length>1)return h
        const limb=h.limb==='L'?'R':'L'
        const key=({C:'A',A:'C',X:'C',R:'C'})[h.key]||h.key
        return {...h,limb,key}
      })})
      const next={...f,events}
      if(JSON.stringify(events)!==JSON.stringify(f.events)&&!F.validate(next)&&awkward(next)<=difficulty){
        next.score=F.score(next)
        return next
      }
    }
    return null
  }
  function landing(f){
    const tick=f.length*96
    const recent=f.events.filter(e=>tick-e.tick<=48)
    const free=(limb,span)=>!recent.some(e=>tick-e.tick<=span&&e.hits.some(h=>h.limb===limb))
    const foot={limb:'K',key:'K'}
    const hands=[{limb:'R',key:'A'},{limb:'L',key:'C'}]
    const hand=hands.find(h=>free(h.limb,32))
    // A free hand can mark beat one on its own after a kick double.
    // Otherwise leave an eighth for recovery before the crash and kick.
    const kickReady=free('K',24)
    const instant=kickReady||!!hand&&f.type!==7
    const event=(offset,hits)=>({tick:tick+offset,hits,accent:!!hits.length,beat:f.length,
      n:instant?1:2,duration:instant?96:48})
    if(instant)return [event(0,[hand,kickReady?foot:null].filter(Boolean))]
    return [event(0,[]),event(48,[hand||hands[0],foot])]
  }
  return {forms,library,voices,splitVoice,awkward,block,size,build,safe,study,nextStudy,choices,combine,revoice,pause,batch,replace,variation,landing}
})(typeof module==='undefined'?Stickings:require('./stickings.js'),
   typeof module==='undefined'?Fills:require('./generator.js'))
if(typeof module!=='undefined')module.exports=Training
