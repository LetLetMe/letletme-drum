// Each token is one sixteenth. B belongs to this dictionary only. The
// random-fill template language uses a different encoding for its hits.
const Stickings = (() => {
  // Check the join back to the first accent as part of every sticking.
  // Leave a free slot for a hand travelling between snare and hi-hat.
  const patterns = {
    3: ['RLK','RKK','RLL','RKL','LRK','BLK','BRK','R(LK)K'],
    4: ['RLKK','RLRK','RKRL','RLLK','RLRL','BRLK','BLRK','RKBL','RL(RK)K','RLK(LK)'],
    5: ['RLRKK','RLLRK','RLKRL','RLRLK','RKLKK','BRLKK','BLRLK','RLKBK','RLR(LK)K'],
    6: ['RLRLKK','RLKRLK','RLLRKK','RKLKRK','RLKKRL','BRLRLK','BLKRKK','RLKBLK','RL(RK)LRK','RLR(LK)RK'],
    7: ['RLRLRKK','RLKRLKK','RLRKRLK','RLLRLRK','RLKKRLK','BRLKRLK','BLRLRKK','RLRKBLK','RLR(LK)RLK'],
    8: ['RLRKRLKK','RLRLRLKK','RLKKRLKK','RLRRLRLL','RLKRLKLK','BRLKBLRK','BLRKRLKK','RLKKBRLK','RL(RK)LRLKK']
  }
  const tokens=code=>code.match(/\([RL]K\)|[BRLK]/g)
  const kind=code=>code.includes('B')?'双手齐击':code.includes('(')?'手脚齐击':'线性'
  const moves={
    R:[['R','S']],L:[['L','S']],K:[['K','K']],
    B:[['L','S'],['R','T']],
    '(RK)':[ ['R','H'],['K','K'] ],
    '(LK)':[ ['L','H'],['K','K'] ]
  }
  // B puts R on the high tom and L on the snare. Keep the next stroke
  // on that hand's surface so the player can use the rebound.
  function stroke(slots,i) {
    const token=slots[i%slots.length]
    const prev=slots[(i+slots.length-1)%slots.length]
    if (token==='R' && prev==='B') return [{limb:'R',key:'T'}]
    return moves[token].map(([limb,key])=>({limb,key}))
  }
  function study(code) {
    const slots=tokens(code)
    const n=slots.length
    // Repeat whole groups, then release. Never truncate a group at a beat.
    const repeats=Math.floor(16/n)
    const total=repeats*n, length=Math.ceil(total/4)
    const events=Array.from({length:length*4},(_,i)=>{
      const token=i<total?slots[i%n]:null
      const hits=token?stroke(slots,i):[]
      return {tick:i*24,duration:24,n:4,beat:Math.floor(i/4),hits,
        label:token==='B'?'B':undefined,accent:i<total && i%n===0}
    })
    return {title:code,start:1,length,words:Array(length).fill('....'),events,
      group:String(n).repeat(repeats),repeats,rest:events.length-total}
  }
  return {patterns,tokens,kind,study}
})()
if (typeof module!=='undefined') module.exports=Stickings
