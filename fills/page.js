const sheet=document.querySelector('#sheet')
const landing=document.querySelector('#landing')
const statusLine=document.querySelector('[role=status]')
document.querySelector('#legend').innerHTML=FillScore.legend()
let exercises=[], originals=[], printing=false, revision=0

function render(only) {
  const scores=sheet.querySelectorAll('.score')
  if (!scores.length) return
  const width=Math.floor(scores[0].clientWidth)
  scores.forEach((el,i)=>{
    if(only!=null&&only!==i)return
    const next=landing?.checked?Training.landing(exercises[i]):null
    el.innerHTML=FillScore.systems(exercises[i],width,printing,next)
  })
}

function meta(f,i){
  const [title,detail,voicing]=Fills.describe(f)
  const number=String(i+1).padStart(2,'0')
  const changed=f!==originals[i]
  return `<div class="label"><b>${number}</b><h2>${title}</h2></div>
    <div class="detail">${detail}</div>
    ${voicing?'<div class="voicing">'+voicing+'</div>':''}
    <small>${f.length} 拍 · 第 ${f.start} 拍起${changed?' · 变奏':''}</small>
    ${landing?`<div class="row-actions">
      <button data-action="replace" aria-label="单条刷新 ${number}">单条刷新</button>
      <button data-action="vary" aria-label="同句变奏 ${number}">同句变奏</button>
      ${changed?'<button class="changed" data-action="undo" aria-label="还原 '+number+'">还原</button>':''}
    </div>`:''}`
}

function refresh() {
  // An older cached HTML page may still load the script without the new controls.
  exercises=landing?Training.batch(Math.random,exercises):Fills.generate(Math.random,exercises)
  originals=exercises.slice()
  sheet.innerHTML=exercises.map((f,i)=>`<article data-row="${i}">
    <div class="meta">${meta(f,i)}</div>
    <div class="score"></div>
  </article>`).join('')
  render()
  statusLine.textContent='已生成第 '+(++revision)+' 组，共 10 条'
}

function updateRow(index,action){
  const current=exercises[index]
  const next=action==='undo'?originals[index]:
    action==='vary'?Training.variation(current):Training.replace(exercises,index)
  if(!next){
    statusLine.textContent='暂时没有合适的变化，请再试一次。'
    return
  }
  exercises[index]=next
  if(action==='replace')originals[index]=next
  const row=sheet.querySelector('[data-row="'+index+'"]')
  row.querySelector('.meta').innerHTML=meta(next,index)
  render(index)
  const focus=action==='undo'?'vary':action
  row.querySelector('[data-action="'+focus+'"]').focus({preventScroll:true})
  statusLine.textContent='已更新第 '+(index+1)+' 条'
}
sheet.onclick=e=>{
  const b=e.target.closest('button[data-action]')
  if(b)updateRow(+b.closest('article').dataset.row,b.dataset.action)
}
if(landing)landing.onchange=()=>render()
document.querySelector('#shuffle').onclick=refresh
document.querySelector('#print').onclick=()=>window.print()
document.addEventListener('keydown',e=>{
  if(e.code!=='Space'||e.altKey||e.metaKey||e.ctrlKey||e.target.id==='print'||
    e.target===landing||e.target.dataset?.action) return
  e.preventDefault()
  if(!e.repeat) refresh()
})
let lastWidth
new ResizeObserver(([entry])=>{
  if(lastWidth!==entry.contentRect.width) {
    lastWidth=entry.contentRect.width
    render()
  }
}).observe(sheet)
window.addEventListener('beforeprint',()=>{printing=true;render()})
window.addEventListener('afterprint',()=>{printing=false;render()})
window.addEventListener('pageshow',e=>{if(e.persisted)refresh()})
refresh()
