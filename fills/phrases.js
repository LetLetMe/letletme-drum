// Each word is a quarter note. Its length sets the subdivision (2/3/4/6/8).
// Uppercase accents, . rest, b snare+kick, c crash+kick, d mid+floor,
// h closed hat, y ride. A slash offers a complete alternate beat, never a dice roll per hit.
const FillBook = (() => {
  const sticking = [
    'RLK','RKK','RLL','RLKK','RLRK','RKRL','RLLK','RLRL',
    'RLRKK','RLLRK','RLKRL','RLRLKK','RLKRLK','RLLRKK','RKLKRK',
    'RLRKRLKK','RLRLRLKK'
  ]
  // Paths advance on hand strokes, so feet and silence never skip a tom.
  const paths = {
    下行: ['SSTTMMFF','SSSSTTMMFF','STTMMFF'],
    上行: ['FFMMTTSS','FMTTSS','MMTTSS'],
    问答: ['SSTTSSMM','SSMMSSTT','STSSMMSS'],
    回转: ['TTMMFFMMTTSS','SSMMFFMMSS','TTMMTTSS'],
    双击: ['SSSSTTMM','SSTTMMFF','TTMMFFMM'],
    轻重: ['SSSSMMSS','SSSTSSMM','SSSSSTTS']
  }
  // Whole-beat responses with the same accent anchors. The last note may
  // anticipate the next beat, or be held back to make room for the answer.
  const responses = {
    'R.kL':['R..L','RlkL'], 'R..l':['R.kl','Rk.l'], 'R...':['R.k.','R..k'],
    'R.lK':['R..K','RlkK'], '.Rlk':['.R.k','.Rl.'], 'R.k.':['Rl..','R..k'],
    'Rl..':['R.k.','R..l'], 'Rllk':['R.lk','Rll.'], 'Rlk.':['R..k','Rl.k'],
    'RkRl':['R.Rl','RkR.'], 'RllK':['R.lK','Rl.K'], 'RlkRlk':['Rl.Rlk','RlkR.k'],
    'RlrLkk':['Rl.Lkk','RlrL.k'], 'RllRkk':['R.lRkk','RllR.k'],
    'RlrkRlkk':['Rl.kRlkk','RlrkR..k'], 'Rlrk..Rl':['Rl.k..Rl','Rlrk.R.l'],
    'RlrL..kk':['Rl.L..kk','RlrL...k'], 'R.k':['R..','Rlk']
  }
  const groups = [
    // 01 – the last sixteenth anticipates the next beat
    ['十六分切分', 'R&B', [
      ['轻重','.RlK/.Rl.'], ['问答','R.Lk/R.L.'], ['上行','..Rl/..Rk'],
      ['下行','rL.k/rL.R'], ['轻重','.kR./.kRl'], ['回转','Rk.L/R..L'],
      ['问答','.Rl. .kRk/.kR.'], ['轻重','R..l K.R./K.Rl'],
      ['下行','r.Lk .Rlk/.Rl.'], ['双击','..Rk L.rL/L..R'],
      ['上行','k.Rl ..R./.kR.'], ['问答','H.lR .k.L/.krL'],
      ['轻重','.k.R l.Rk/l.R.'], ['回转','Rl.K .rL./.rLk']
    ]],
    // 02 – broken 32nds, including the late cymbal and the single gap before the foot
    ['三十二分短句','流行',[
      ['双击','RlrL..k./RlrL..kl'], ['下行','..RlrlK./..Rlrl.k'],
      ['问答','R.k.Rlrl/R...Rlrl'], ['回转','Rllk.Rl./Rllk..Rl'],
      ['上行','.RlkRlk./.RlkRl..'], ['轻重','Rlk..C../Rlk..C.k'],
      ['双击','Ylrl.kRl/Ylrl..Rk'], ['下行','...RlrlK/...Rlrkk'],
      ['问答','Rlk..RlK/Rlk..R.k'], ['轻重','.rlk.Rk./.rlk.R.k'],
      ['回转','RlrkR.../RlrkRl..'], ['上行','k..RlkR./k..Rlk.R']
    ]],
    // 03 – accent positions stay fixed across the beat line, even with missing strokes
    ['跨拍重音','R&B',[
      ['问答','RlkR l.Rk/lkRl','332'], ['下行','R.lR lkR./l.Rk','332'],
      ['双击','RlkR .Lrk/kL.k','323'], ['轻重','Rl.R lK.r/.Krl','323'],
      ['回转','RkRl .Rlk/kRl.','233'], ['上行','R.Rk lR.k/.Rlk','233'],
      ['问答','Rlkr .Lrk/lR.k','53'], ['下行','Rl.R lk.r/.krl','35'],
      ['轻重','R.lr K.rl/Kr.l','44'], ['双击','RllR k.D./klD.','332']
    ]],
    ['手脚交替','流行',[
      ['下行','RkL. Rlkk/R.kk'], ['问答','.Rkk LkR./L.Rk'],
      ['轻重','k.Rl kkR./kk.R'], ['回转','Rllk k.Rl/k.R.'],
      ['双击','RlR. ..RlkkR./..RlkkrL'], ['下行','.kRk Rlrk..kk/Rlrk.Rkk'],
      ['问答','R.kk Rk.L/RkL.'], ['上行','Rkk. .LkR/.L.R'],
      ['轻重','Rk.R lkkrL./lkkr.k'], ['双击','Rlr.kk R.Lk/R..L']
    ]],
    ['六连音移鼓','流行',[
      ['下行','RlrLrl ..Rk/..Rl'], ['双击','..Rk RlrL../RlrLk.'],
      ['回转','RlkRlk Rl.R../Rl.Rk.'], ['上行','R.. RllRkk/RlkRlk'],
      ['下行','.kR. RkLrlR/RkLr.k'], ['问答','RllR.. .LrK/.Lrk'],
      ['双击','RlrLk. RlkRl./Rl.Rl.'], ['回转','R. ..RlRk/..RlR.'],
      ['上行','RklK.r Lr.K/Lr.k'], ['下行','Rl.R Rlk.../Rlkr..']
    ]],
    ['混合细分','现代流行',[
      ['下行','R.kL RlkRlk Rl../Rl.k'], ['问答','.RlK RlrkRlkk R./.R'],
      ['回转','RlkR.. RlrlK.Rl R.k./R..k'], ['双击','Rlrk..Rl .kRl Rl.K/R..K'],
      ['上行','R.l RllRkk .Rlk/.R.k'], ['下行','R. Rl.K ..RlrlK./..Rlrl.k'],
      ['问答','RlRk ..Rlk. RlrkRl../Rlrk...L'], ['回转','RlkRlk Rl....Rl .RkL/.R.L'],
      ['轻重','.Rl. R.k RlrLk./RlrL..'], ['双击','RlrL..kk Rl.k .RlkR./.Rlk..']
    ]],
    // 07 – a pickup, then an answer away from the downbeat
    ['延迟进入','慢歌',[
      ['问答','..Rl .K.R/.KrL'], ['下行','.kRl ..C./..Ck'],
      ['上行','...K Rk.L/R.kL'], ['回转','.Rlk .Lr..K/.Lr.K.'],
      ['轻重','..R. k..L/k.rL'], ['双击','..Rlk. .Rlk/.R.k'],
      ['下行','...k RkkL Rl.K .R../.R.k'], ['轻重','.R.k ..L. rL.k ..C./..Ck'],
      ['回转','..Rl .kR. ..Rl .K.r/.Kr.'], ['上行','.k.R l..K .k.R l.R./l.Rk'],
      ['双击','..Rk Lr.k ..Rk LrLk../LrL...'], ['问答','.R.. rL.k .R.. rL.R/rL.k']
    ]],
    ['Gospel Chops','Gospel',[
      ['下行','RlkRlk R..K RlkRlk RllK../RllKk.'],
      ['问答','R.k. RlrkRlkk R.k. RllRkk/RllRk.'],
      ['双击','Rllk Rllk .Rlk RlrLkk/RlrL..'],
      ['回转','RklKrk R.L. RklKrk R..L/R.Lk'],
      ['上行','.Rlk RlkrL. .Rlk Rlrkk.R./Rlrkk.Rl'],
      ['下行','RlrLkk Rl.. RlrLkk D./.D'],
      ['轻重','RkRl .kRk RkRl ..RlkkR./..RlkkRl'],
      ['双击','RllRkk R.. RllRkk .Rlk/.R.l'],
      ['问答','Rlkk R.kL Rlkk Rl.Rk./Rl.R..'],
      ['回转','Rlk. RlkRlK Rlk. RlkR..kk/RlkRl...']
    ]],
    ['两拍综合','R&B',[
      ['问答','Rk.L .rLk/.rL.'], ['上行','R.l Rlk.Rk/Rlk.R.'],
      ['双击','.Rlk Rl..Rlkk/Rl..Rlk.'], ['回转','RlkRl. .R.k/.Rlk'],
      ['轻重','B..l .RkL/.R.L'], ['下行','R...Rlkk .R.l/.Rlk'],
      ['问答','R.lK ..RlRk/..RlR.'], ['回转','.kRk RkLkR./RkLk..'],
      ['双击','Rl.R..kk D..k/D.k.'], ['下行','..Rl Rlkk..Rl/Rlkk.R..']
    ]],
    ['四拍综合','慢歌',[
      ['下行','R..l .K.R R..l .KrlR./.Krl..'],
      ['回转','H.kL Rl.. H.kL Rlrl..K./Rlrl..Kl'],
      ['问答','R.k .RlK R.k RlkRl./RlkR..'],
      ['双击','RllK .R.. RllK .Rl.Rk/.Rl.R.'],
      ['上行','RlkR lkR. RlkR l.Rk/l.R.'],
      ['轻重','.R.k L..k .R.k Lr.K/L.rK'],
      ['下行','R. .Rlk RlrLkk R....C../R....C.k'],
      ['回转','RlrkRlkk R... .Rlk RlkR../RlkRk.'],
      ['问答','D..k Rl.K D..k Rl.Rl.../Rl..Rl..'],
      ['双击','R.. .Rl. R.. .RlkkR../.RlkkRl.']
    ]]
  ]
  const phrases = groups.flatMap(([title,style,rows],i) => rows.map(([route,pattern,group],j) => {
    const beats = pattern.split(' ').map(word => word.split('/'))
    return { id: (i+1)+'-'+(j+1), type:i+1, title, style, route, group, beats, length:beats.length }
  }))
  // One cell per sixteenth. A dot occupies a cell, a unison never adds one.
  // Uppercase is assigned only after composition, at each group boundary.
  const cells = {
    2:['rl','rk','lk','r.'],
    3:['rlk','rlk','rkl','rll','rkk','r.k','rl.'],
    4:['rlkk','rlkk','rlrk','rllk','rklk','r.lk','rl.k','rlk.'],
    5:['rlrkk','rllkk','rlkrl','rlrlk','rl.kr','rlk.l','rlr.k'],
    6:['rlrlkk','rlkrlk','rllrlk','rlkkrl','rlk.rl','rl.rlk','rlrk.k'],
    8:['rlrkrlkk','rlrlrlkk','rlkk.rlk','rlk.rl.k']
  }
  const forms = ['5533','664','556','33334','3346','3436','4336','4444','88','3634','5353']
  const grouped = forms.map((group,i)=>({
    id:'groups-'+group,route:['问答','下行','回转','双击'][i%4],length:4,group
  }))
  return {phrases,sticking,paths,responses,cells,grouped}
})()
if (typeof module !== 'undefined') module.exports = FillBook
