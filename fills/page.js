const sheet=document.querySelector('#sheet')
document.querySelector('#legend').innerHTML=FillScore.legend()
let exercises=[], printing=false, revision=0

function render() {
  const scores=sheet.querySelectorAll('.score')
  if (!scores.length) return
  const width=Math.floor(scores[0].clientWidth)
  scores.forEach((el,i)=>{
    el.innerHTML=FillScore.systems(exercises[i],width,printing)
  })
}

function refresh() {
  exercises=Fills.generate(Math.random,exercises)
  sheet.innerHTML=exercises.map((f,i)=>{
    const [title,detail,voicing]=Fills.describe(f)
    return `<article>
      <div class="meta">
        <div class="label"><b>${String(i+1).padStart(2,'0')}</b><h2>${title}</h2></div>
        <div class="detail">${detail}</div>
        ${voicing?'<div class="voicing">'+voicing+'</div>':''}
        <small>${f.length} 拍 · 第 ${f.start} 拍起</small>
      </div>
      <div class="score"></div>
    </article>`
  }).join('')
  render()
  document.querySelector('[role=status]').textContent='已生成第 '+(++revision)+' 组，共 10 条'
}
document.querySelector('#shuffle').onclick=refresh
document.querySelector('#print').onclick=()=>window.print()
document.addEventListener('keydown',e=>{
  if(e.code!=='Space'||e.altKey||e.metaKey||e.ctrlKey||e.target.id==='print') return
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
