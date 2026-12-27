// Static version of the song pages' SVG staff, cross heads, rests and beat beams.
const FillScore = (F => {
  const {kit,lane}=F
  const line=(x,y,X,Y,width=1,color='currentColor')=>
    `<path d="M${x} ${y}L${X} ${Y}" fill="none" stroke="${color}" stroke-width="${width}"/>`
  const staff=(left,right,y,gap)=>Array.from({length:5},(_,i)=>
    line(left,y+i*gap,right,y+i*gap,.85,'#607370')).join('')
  const cymbal=k=>'CHARX'.includes(k)
  function head(k,x,y,ghost=false) {
    const body=cymbal(k)
      ? line(-4,-4,4,4,1.9)+line(-4,4,4,-4,1.9)
      : '<ellipse rx="5.9" ry="4.3" transform="rotate(-18)" fill="currentColor"/>'
    const parens=ghost?'<path d="M-7-6Q-12 0-7 6 M7-6Q12 0 7 6" fill="none" stroke="currentColor" stroke-width="1.3"/>':''
    return `<g transform="translate(${x} ${y})" data-kit="${k}">${body+parens}</g>`
  }
  function ledger(k,x,y,gap) {
    let out=''
    for (let i=-2;i>=lane[k];i-=2) out+=line(x-9,y+i*gap/2,x+9,y+i*gap/2,1.25)
    return out
  }
  function legend() {
    return Object.entries(kit).map(([k,name])=>
      `<span><svg viewBox="0 0 36 54" aria-hidden="true">${staff(1,35,20,7)+ledger(k,18,20,7)+head(k,18,20+3.5*lane[k])}</svg>${name}</span>`).join('')
  }
  function rest(x,y,beams) {
    let out=line(x+4,y-9,x-3,y+10+(beams-1)*4,1.65)
    for(let i=0;i<beams;i++) {
      const a=x+4-i*2,b=y-9+7*i
      out+=`<circle cx="${a-7}" cy="${b}" r="2.35" fill="currentColor"/><path d="M${a-9} ${b}q4 6 9 0" stroke="currentColor" fill="none" stroke-width="1.5"/>`
    }
    return out
  }
  const depth={1:0,2:1,3:1,4:2,6:2,8:3}
  const text=(x,y,t,cls)=>`<text x="${x}" y="${y}" class="${cls}" text-anchor="middle">${t}</text>`
  const top=67, beamY=25, gap=10

  // Consolidate only binary, metrically aligned rests. Tuplet slots stay explicit.
  function notation(events) {
    const out=[]
    for (let i=0;i<events.length;) {
      const e=events[i]
      let span=1
      if (!e.hits.length && [4,8].includes(e.n)) {
        for (let size=e.n/2;size>=2;size/=2) {
          if (e.tick%(size*e.duration)===0 && i+size<=events.length &&
              events.slice(i,i+size).every(p=>!p.hits.length&&p.n===e.n)) {
            span=size
            break
          }
        }
      }
      out.push({...e,slot:i,duration:e.duration*span,beams:depth[e.n/span]})
      i+=span
    }
    return out
  }
  function beat(events,left,width,count) {
    // Count time, not events: two 32nds can share one sixteenth slot.
    const n=events[0].n
    const points=notation(events).map(e=>{
      const x=left+width*((e.tick%96)+48/e.n)/96
      return {...e,x,stem:x+(cymbal(e.hits[0]?.key)?4:5)}
    })
    let out=text(points[0].x,141,count,'count')
    if(n===3||n===6) {
      const from=points[0].x-4,to=points.at(-1).x+5,c=(from+to)/2
      out+=`<g data-tuplet="${n}">${line(from,11,from,6)+line(from,6,c-9,6)+
        text(c,10,n,'tuple')+line(c+9,6,to,6)+line(to,6,to,11)}</g>`
    }
    for (const [i,e] of points.entries()) {
      const {x,stem,hits,beams}=e
      out+=`<g data-tick="${e.tick}" data-duration="${e.duration}" data-beams="${beams}">`
      if(!hits.length) out+=`<g class="rest">${rest(x,top+19,beams)}</g>`
      else {
        const ys=hits.map(h=>top+lane[h.key]*gap/2)
        const max=Math.max(...ys)
        out+=line(stem,max+(hits.length===1&&cymbal(hits[0].key)?3.8:0),stem,beamY,1.5)
        hits.forEach(({key},j)=>{ out+=ledger(key,x,top,gap)+head(key,x,ys[j],e.ghost) })
        const before=points[i-1]?.hits.length,after=points[i+1]?.hits.length
        for(let level=0;level<beams;level++) {
          const y=beamY+level*(cymbal(hits[0].key)&&!before&&!after?5:6)
          if(after && points[i+1].beams>level) out+=line(stem-.7,y,points[i+1].stem+.7,y,3.8)
          else if(!before) out+=`<path d="M${stem} ${y-1}q12 7 6 16q1-8-6-11Z" fill="currentColor"/>`
        }
        if(e.accent) out+=`<path class="accent" d="M${x-6} 13l13 3.5-13 3.5" stroke="currentColor" stroke-width="1.8" fill="none"/>`
        const sticking=text(x,124,e.label ?? hits.map(h=>h.limb).join(''),'limb')
        out+=hits.length>1?'<g class="unison">'+sticking+'</g>':sticking
      }
      out+='</g>'
    }
    return out
  }
  // Group bands use a separate row. Keep the beat beams and the triplet
  // brackets independent from the groups of sixteenths.
  function bands(group,start,stop,from,to) {
    let slot=0,out=''
    const x=i=>from+(i-start)*(to-from)/(stop-start)
    for(const size of [...group].map(Number)) {
      const end=slot+size
      if (slot<stop && end>start) {
        const left=x(Math.max(start,slot))+2,right=x(Math.min(stop,end))-2
        const label=slot<start?'续':size+'格'
        out+='<g class="group-band" data-group-start="'+slot+'">'+
          line(left,12,right,12,1.2,'#538e82')+
          (slot>=start?line(left,7,left,13,2,'#21665d'):'')+
          text((left+right)/2,9,label,'span-label')+'</g>'
      }
      slot=end
    }
    return out
  }

  function systems(f,available,print=false,landing=null) {
    // Break only between beats. Reserve enough space for parentheses and flags.
    const beats=f.words.map((word,i)=>{
      const points=f.events.filter(e=>e.beat===i)
      const cell=f.splitCount?47:f.group||points.some(e=>e.hits.length>=3)?29:25
      return {i,points,min:Math.max(78,word.length*cell)}
    })
    const inset=49
    const tail=landing?76:0
    const division=f.words[0].length
    const extra=f.group && division===6?16:0
    const lines=[[]]
    let used=inset
    const limit=print?900:Math.max(available,240)
    for (const b of beats) {
      if (lines.at(-1).length && used+b.min+(b===beats.at(-1)?tail:0)>limit) {lines.push([]); used=inset}
      lines.at(-1).push(b)
      used+=b.min
    }
    // Avoid a lone fourth beat on mobile where two equal systems fit.
    if (lines.length===2&&lines[0].length===3&&lines[1].length===1&&
        inset+lines[0][2].min+lines[1][0].min+tail<=limit) lines[1].unshift(lines[0].pop())
    return lines.map((row,j)=>{
      const min=row.reduce((sum,b)=>sum+b.min,0)
      const ending=j===lines.length-1?tail:0
      const width=print?900:Math.max(min+inset+ending,Math.min(limit,row.length*395+inset+ending))
      const end=width-5
      let out=staff(1,end,top,gap)+line(1,top,1,top+40,1.6)
      for(const x of [10,17]) out+=line(x,top+10,x,top+30,3.8)
      if (!j) out+=text(34,top+18,'4','meter')+text(34,top+38,'4','meter')
      let x=j?25:inset
      const first=row[0].i*division
      const ribbon=f.group?bands(f.group,first,first+row.length*division,x,end-ending):''
      const free=end-x-min-ending
      for(const b of row) {
        const w=b.min+free/row.length
        if(x>inset) out+=line(x,top-4,x,top+44,.7,'#b0c2bf')
        out+=beat(b.points,x,w,f.start+b.i)
        x+=w
      }
      if(ending){
        out+='<g class="landing">'+line(x-2,top,x-2,top+40,1.1)+line(x+1,top,x+1,top+40,1.7)+
          text(x+ending/2,10,'下一小节','span-label')+beat(landing,x+3,ending-3,1)+'</g>'
      }
      if (j===lines.length-1) out+=line(end,top,end,top+40,1.8)
      if(f.group) out=ribbon+'<g transform="translate(0 '+(7+extra)+') scale(1 .95)">'+out+'</g>'
      return `<svg class="system" role="img" aria-label="${f.title}，第 ${f.start+row[0].i} 拍起，${row.length} 拍" viewBox="0 0 ${width} ${146+extra}" width="${width}" height="${146+extra}">${out}</svg>`
    }).join('')
  }
  return {legend,systems,notation}
})(typeof module==='undefined'?Fills:require('./generator.js'))
if (typeof module!=='undefined') module.exports=FillScore
