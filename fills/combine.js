const byId=id=>document.getElementById(id)
const strip=byId('parts'), staff=byId('staff')
let form,parts,initial,printing=false
function draw(){
  const f=Training.build(parts)
  staff.innerHTML=FillScore.systems(f,staff.clientWidth,printing)
}
function card(p,i){
  const n=Training.size(p)
  const valid=Training.choices(parts,i)
  const options=Training.library[n].map(code=>
    `<option ${code===p.code?'selected':''} ${valid.includes(code)?'':'disabled'}>${code}</option>`).join('')
  const label='第 '+(i+1)+' 组'
  const disabled=p.locked?'disabled':''
  const detail=[p.voice===Training.splitVoice?'32分重音':'',p.gap?'尾休 '+p.gap+' 格':''].filter(Boolean)
  return `<div class="part ${p.locked?'locked':''}" data-index="${i}">
    <div class="part-title"><span>${String(i+1).padStart(2,'0')}　${n} 格</span>
      <button class="lock" aria-label="锁定${label}" aria-pressed="${p.locked}">${p.locked?'已锁定':'锁定'}</button></div>
    <select aria-label="${label}手法" ${disabled}>${options}</select>
    <div class="part-foot"><span>${detail.join(' · ')||Stickings.kind(p.code)}</span>
    <button class="reroll" aria-label="更换${label}" ${disabled||valid.length===1?'disabled':''}>↻ 更换</button></div>
  </div>`
}
function render(message=''){
  const focus=document.activeElement
  const focusIndex=focus.closest('[data-index]')?.dataset.index
  const role=focus.tagName==='SELECT'?'select':'.'+focus.className
  strip.innerHTML=parts.map(card).join('')
  if(focusIndex!=null)strip.children[focusIndex].querySelector(role)?.focus({preventScroll:true})
  const locked=parts.every(p=>p.locked)
  byId('mix').disabled=locked
  byId('voice').disabled=locked
  byId('gap').disabled=!parts.some(p=>!p.locked&&!p.gap)
  byId('reset').disabled=locked
  byId('notice').textContent=locked?'所有音组已锁定，解锁一组即可继续。':message
  byId('pattern').textContent=[...form].join(' + ')
  const length=Training.build(parts).length
  byId('start').textContent=length+' 拍 · 第 '+(5-length)+' 拍起'
  draw()
}
function choose(formCode){
  if(form===formCode)return
  form=formCode
  const length=[...form].reduce((s,n)=>s+Number(n),0)/4
  for(const b of byId('lengths').children)b.setAttribute('aria-pressed',String(+b.value===length))
  byId('forms').innerHTML=Training.forms[length].map(f=>
    `<button value="${f}" aria-pressed="${f===form}">${[...f].join(' + ')}</button>`).join('')
  parts=Training.combine(form)
  initial=parts.slice()
  render('选定喜欢的音组，锁定后再换其他组。')
}
for(const id of ['lengths','forms'])byId(id).onclick=e=>{
  const b=e.target.closest('button')
  if(!b||b.getAttribute('aria-pressed')==='true')return
  choose(id==='forms'?b.value:Training.forms[b.value][0])
}
function change(i,code){
  if(parts[i].locked||!Training.choices(parts,i).includes(code))return
  parts[i]=Training.block(code)
  render('第 '+(i+1)+' 组已更换，其余音组保持不变。')
}
strip.onchange=e=>change(+e.target.closest('[data-index]').dataset.index,e.target.value)
strip.onclick=e=>{
  const b=e.target.closest('button')
  if(!b)return
  const i=+b.closest('[data-index]').dataset.index,p=parts[i]
  if(b.classList.contains('lock')){
    parts[i]={...p,locked:!p.locked}
    render('第 '+(i+1)+' 组已'+(p.locked?'解锁。':'锁定。'))
  }else{
    const pool=Training.choices(parts,i).filter(c=>c!==p.code)
    change(i,pool[Math.floor(Math.random()*pool.length)])
  }
}
byId('mix').onclick=()=>{
  const next=Training.combine(form,parts)
  if(next){parts=next;render('已重新组合，锁定的音组保持不变。')}
  else render('相邻音组限制了接手，试着解锁一组。')
}
byId('voice').onclick=()=>{
  const next=Training.revoice(parts)
  const changed=next.some((p,i)=>p!==parts[i])
  parts=next
  const split=parts.flatMap((p,i)=>p.voice===Training.splitVoice?[i+1]:[])
  render(split.length?'第 '+split.join('、')+' 组用 32分重音，组首一格打两下，前重后轻。':
    changed?'手法和重音保持不变。B 的左右手分别打靠左、靠右的鼓。':'当前没有可移动的手音。')
}
byId('gap').onclick=()=>{
  const next=Training.pause(parts)
  if(!next)return
  parts=next
  render('从组尾留出空间，组首重音和总时值不变。')
}
byId('reset').onclick=()=>{
  const restored=parts.map((p,i)=>p.locked?p:initial[i])
  if(!Training.safe(Training.build(restored.map(p=>({...p,gap:0}))).events)){
    render('原版与锁定的音组接手冲突，解锁后再恢复。')
    return
  }
  parts=restored
  render('未锁定的音组已恢复到选择分组时的版本。')
}
byId('legend').innerHTML=FillScore.legend()
choose('332')
new ResizeObserver(draw).observe(staff)
window.addEventListener('beforeprint',()=>{printing=true;draw()})
window.addEventListener('afterprint',()=>{printing=false;draw()})
