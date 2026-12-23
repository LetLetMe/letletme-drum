const Fills = (book => {
  const {phrases, paths, sticking} = book
  const kit = {S:'军鼓', K:'底鼓', T:'高桶', M:'中桶', F:'落地桶', H:'踩镲', R:'叮叮镲', C:'Crash 1', A:'Crash 2', X:'China'}
  const lane = {C:-2,A:-3,X:-4,R:0,H:-1,T:1,M:2,S:3,F:5,K:7}
  const reach = {H:-1,C:0,S:0,T:1,M:2,F:3,A:3,X:3,R:3}
  const pick = (a,rng) => a[Math.floor(rng()*a.length)]
  const swap = h => h==='R'?'L':h==='L'?'R':h
  const divisions = {2:'八分',3:'三连',4:'十六分',6:'六连',8:'三十二分'}
  const modes = ['原句','轻变','深变','组合']
  const groups = new Map()
  for (const p of phrases) {
    const key = p.type+'-'+p.length
    if (!groups.has(key)) groups.set(key,[])
    groups.get(key).push(p)
  }

  function vary(p,mode,rng) {
    const words = p.beats.map(([base])=>base)
    if (mode>=2) {
      // Exchange an entire answer, keeping the meter and the opening motif.
      const end = words.length-1
      words[end] = p.beats[end][1] || words[end]
      if (mode===3 && !p.group && words.length>1) {
        const answers = groups.get(p.type+'-'+p.length)
          .filter(q=>q!==p && q.beats[end][0].length===words[end].length)
        if (answers.length) words[end] = pick(pick(answers,rng).beats[end],rng)
      }
      // Change one inner beat while retaining the original accent contour.
      const mutable=words.flatMap((word,i)=>i<end && book.responses[word]?[i]:[])
      if (!p.group && mutable.length && (mode===3||rng()<.6)) {
        const i=pick(mutable,rng)
        words[i]=pick(book.responses[words[i]],rng)
      }
      // A rudiment fits into an existing run, without erasing any accents or gaps.
      if (mode===3 || rng()<.5) {
        const runs = words.flatMap((w,i)=>Array.from(w.matchAll(/[rlk]{3,}/ig),m=>({i,at:m.index,run:m[0]})))
        if (runs.length) {
          const {i,at,run} = pick(runs,rng)
          const rudiment = pick(sticking.filter(s=>s.length<=run.length),rng)
          const part = [...rudiment].map((c,j)=>run[j]===run[j].toUpperCase()?c:c.toLowerCase()).join('')
          words[i] = words[i].slice(0,at)+part+words[i].slice(at+part.length)
        }
      }
    }
    return words
  }

  function arrange(p,mode,rng) {
    const words = vary(p,mode,rng)
    const path = mode ? pick(paths[p.route].slice(1),rng) : paths[p.route][0]
    const mirror = mode>0 && rng()<.35
    const crash = mode ? pick(['C','C','A','X'],rng) : 'C'
    const hands = words.join('').match(/[rl]/ig)?.length || 1
    // Stretch the contour to fit the phrase. Repeat its contour for longer answers.
    const cycles = Math.max(1,Math.round(hands/path.length))
    const contour = path.repeat(cycles)
    let step=0
    const previousHand={}
    const drums='STMF'
    // Keep same-hand doubles together. Move at most one neighboring drum in 24 ticks.
    function playableTarget(limb,target,tick) {
      const prev=previousHand[limb]
      if (!prev) return target
      const dt=tick-prev.tick
      const span=dt<=16?0:dt<=24?1:dt<=32?2:4
      const from=reach[prev.key]
      return drums[Math.max(0, Math.min(3, Math.max(from-span,Math.min(from+span,reach[target]))))]
    }
    const events=[]
    for (const [beat,word] of words.entries()) {
      const n=word.length, duration=96/n
      for (const [i,char] of [...word].entries()) {
        const code=char.toUpperCase(), hits=[]
        const tick=beat*96+i*duration
        function add(limb,key) {
          hits.push({limb,key})
          if (limb!=='K') previousHand[limb]={tick,key}
        }
        if (code==='R'||code==='L') {
          const key=contour[Math.floor(step++*contour.length/hands)]
          const hand=mirror?swap(code):code
          add(hand,playableTarget(hand,key,tick))
        } else if (code==='D') {
          add('L','M')
          add('R','F')
        } else if (code!=='K' && code!=='.') {
          const key={B:'S',C:crash,H:'H',Y:'R'}[code]
          add(key==='H'||key==='C'?'L':'R',key)
        }
        if ('KCB'.includes(code)) add('K','K')
        events.push({tick,duration,n,beat,hits,accent:code!=='.'&&code===char,ghost:false})
      }
    }
    if (mode) {
      const light=events.filter((e,i)=>!e.accent && e.hits.length===1 && e.hits[0].key==='S' &&
        (events[i+1]?.accent||events[i-1]?.accent))
      if (light.length && rng()<.65) pick(light,rng).ghost=true
      // Color one exposed accent. Keep rapid runs on the drums.
      const open=events.filter((e,i)=>e.accent && e.hits.length===1 && e.hits[0].limb!=='K' &&
        (!events[i-1]?.hits.length || !events[i+1]?.hits.length) && e.n<=4)
      if (open.length && rng()<.28 && !events.some(e=>e.hits.some(h=>'CHARX'.includes(h.key)))) {
        const e=pick(open,rng),h=e.hits[0]
        h.key=h.limb==='L'?'C':pick(['A','X','R'],rng)
        if (rng()<.55) e.hits.push({limb:'K',key:'K'})
      }
    }
    return {source:p.id,type:p.type,title:p.title,style:p.style,group:p.group,mode:modes[mode],
      length:p.length,start:5-p.length,words,events}
  }

  const onsets = f=>f.events.filter(e=>e.hits.length)
  const rhythm = f=>f.length+'|'+onsets(f).map(e=>e.tick).join(',')
  const hasDouble = f=>f.events.some((e,i)=>e.hits.some(h=>h.key==='K') &&
    f.events[i+1]?.hits.some(h=>h.key==='K') && e.duration<=24)
  function validate(f) {
    if (![1,2,3,4].includes(f.length)||f.start!==5-f.length) return '起拍'
    let tick=0, previous={}, fast={}, cymbals=0
    for (const e of f.events) {
      if (!Object.hasOwn(divisions,e.n)||e.duration!==96/e.n||e.tick!==tick||
          e.beat!==Math.floor(tick/96)||tick%96%e.duration||tick%96+e.duration>96||
          e.n!==f.words[e.beat]?.length) return '时值'
      if (!e.hits.length&&(e.accent||e.ghost)) return '空拍标记'
      if (e.ghost&&(e.accent||e.hits.length!==1||e.hits[0].key!=='S')) return '弱音'
      const limbs=new Set(),keys=new Set()
      for (const {limb,key} of e.hits) {
        if (!['R','L','K'].includes(limb)||!Object.hasOwn(kit,key)||
          (limb==='K')!==(key==='K')||limbs.has(limb)||keys.has(key)) return '肢体冲突'
        limbs.add(limb)
        keys.add(key)
        if ('CHARX'.includes(key)) cymbals++
        const last=previous[limb]
        if (last) {
          const dt=tick-last.tick
          fast[limb]=dt<=24?(fast[limb]||0)+1:0
          if (limb==='K' && fast.K>=2) return '连续底鼓'
          if (limb!=='K') {
            const jump=Math.abs(reach[key]-reach[last.key])
            if ((dt<=16&&jump>0)||(dt<=24&&jump>1)||(dt<=32&&jump>2)) return '快速移鼓'
            if (dt<=16 && last.short) return '同手连击'
          }
          previous[limb]={tick,key,short:dt<=16}
        } else previous[limb]={tick,key}
      }
      tick+=e.duration
    }
    if (tick!==96*f.length||f.words.length!==f.length) return '总时值'
    const played=onsets(f)
    if (played.length<2 || !played.some(e=>e.accent) || !played.some(e=>e.hits.some(h=>h.limb!=='K'))) return '缺少动机'
    if (cymbals>Math.ceil(f.length/2)) return '镲片过多'
    if (f.type!==3 && played.length===f.events.length) return '缺少断句'
    if (f.type===2 && !/111/.test(f.events.map(e=>Number(!!e.hits.length)).join(''))) return '缺少三十二分短句'
    if (f.type===3) {
      let at=0
      const accents=[...f.group].map(v=>{const pos=at;at+=+v;return pos*24})
      if (played.filter(e=>e.accent).map(e=>e.tick).join()!==accents.join()) return '重音分组'
    }
    if (f.type===4) {
      const sequence=played.map(e=>e.hits.some(h=>h.key==='K')?'K':'H').join('')
      if (!hasDouble(f)||!(/HK+H|KH+K/.test(sequence))) return '双击落点'
    }
    if (f.type===5 && new Set(played.flatMap(e=>e.hits.map(h=>h.key)).filter(k=>'STMF'.includes(k))).size<2) return '移鼓'
    if (f.type===7 && (played[0].tick===0||!played.some(e=>e.accent&&e.tick%96))) return '错位'
    if (f.type===8 && !played.some(e=>e.hits.some(h=>h.key==='K'))) return '缺少脚法'
    return null
  }

  function score(f) {
    const hits=onsets(f), accents=hits.filter(e=>e.accent)
    const contour=hits.flatMap(e=>e.hits.map(h=>h.key)).filter(k=>'STMF'.includes(k))
    const rests=f.events.filter(e=>!e.hits.length).reduce((t,e)=>t+e.duration,0)
    const motifs=f.words.map(w=>w.replace(/[a-z]/g,'o').replace(/[A-Z]/g,'X'))
    const echo=new Set(motifs).size<motifs.length
    const contrast=Math.max(...f.words.map(w=>w.replaceAll('.','').length))-
                   Math.min(...f.words.map(w=>w.replaceAll('.','').length))
    const structure=17+(echo||f.group||f.length===1?5:contrast?4:2)+(hits.length>=3?3:1)
    const pulse=10+(accents.some(e=>e.tick%96)?6:3)+(accents.length<=2*f.length?4:1)
    const last={}
    let flow=20
    for (const e of hits) for(const {limb,key} of e.hits) {
      const prev=last[limb]
      if (prev && limb!=='K' && e.tick-prev.tick<=32 && key!==prev.key) flow--
      last[limb]={key,tick:e.tick}
    }
    const leaps=contour.filter((k,i)=>i && Math.abs(reach[k]-reach[contour[i-1]])>1).length
    const melody=Math.max(0,15-leaps*2-(new Set(contour).size<2?4:0))
    const space=rests>=24 && rests<=f.length*48?15:rests?11:6
    const end=!f.events.at(-1).hits.length||hits.at(-1).accent||hits.at(-1).hits[0].key==='K'?5:3
    return structure+pulse+Math.max(0,flow)+melody+space+end
  }

  function describe(f) {
    const hits=onsets(f)
    const subtitle=f.group?[...f.group].join(' + '):
      f.type===6?f.words.map(w=>divisions[w.length]).join(' → '):
      f.type===4?'底鼓双击':
      f.type===7?'错位重音':
      hits[0].tick===48?'反拍起句':
      hits[0].tick?'弱位起句':
      !f.events.at(-1).hits.length?'尾部留白':
      hits.some(e=>e.ghost)?'幽灵音':
      hasDouble(f)?'底鼓双击':'句中停顿'
    return [f.title,subtitle]
  }

  function generate(rng=Math.random,previous=[]) {
    const long=rng()<.5
    const lengths=[long?2:1,1,2,2,2,3,long?4:2,4,2,4]
    const used=new Set(), recent=new Set(previous.map(rhythm))
    // Reserve the more constrained short phrases first.
    const result=[]
    for (const type of [3,1,2,4,5,7,6,8,9,10]) {
      const pool=groups.get(type+'-'+lengths[type-1])
      const roll=rng(), mode=roll<.15?0:roll<.55?1:roll<.85?2:3
      const candidates=[]
      for (const level of [mode,0,2]) {
        for (let pass=0; pass<(level?3:1); pass++) for (const p of pool) {
          const f=arrange(p,level,rng)
          if (validate(f)||used.has(rhythm(f))) continue
          f.score=score(f)
          candidates.push(f)
        }
        if (candidates.some(f=>!recent.has(rhythm(f)))) break
      }
      const fresh=candidates.filter(f=>!recent.has(rhythm(f)))
      const list=fresh.length?fresh:candidates
      if (!list.length) throw Error('缺少有效乐句 '+type)
      const best=Math.max(...list.map(f=>f.score))
      const weights=list.map(f=>Math.exp((f.score-best)/6))
      let value=rng()*weights.reduce((a,b)=>a+b,0)
      const chosen=list.find((f,i)=>(value-=weights[i])<=0)||list.at(-1)
      used.add(rhythm(chosen))
      result[type-1]=chosen
    }
    return result
  }
  return {kit,lane,arrange,validate,score,rhythm,generate,describe}
})(typeof module==='undefined'?FillBook:require('./phrases.js'))
if (typeof module!=='undefined') module.exports=Fills
