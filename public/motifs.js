// Original 12x12 stitch charts. One letter is one stitch, a dot shows the felt.
export const YARN = {
  r: '#e4002b', g: '#00963f', p: '#ff5fa2', o: '#ff8a00', v: '#7a2bd6',
  y: '#ffd400', t: '#00b3c0', b: '#7b4a1e', c: '#fff6e0', l: '#b5e61d', k: '#2a1630',
};

export const MOTIFS = {
  reindeer: { label: 'startled reindeer', felt: 't', chart: [
    'b.b......b.b', 'bbb......bbb', '.bb......bb.', '..bbbbbbbb..', '.bbccbbccbb.', '.bckcbbckcb.',
    '.bbccbbccbb.', '..bbbbbbbb..', '...bbrrbb...', '...bbrrbb...', '....bkkb....', '.....kk.....'] },
  fruitcake: { label: 'fruitcake nobody asked for', felt: 'p', chart: [
    '............', '.....gg.....', '....grrg....', '.cccccccccc.', 'cccccccccccc', 'bcbbccbbcbbb',
    'bbrbbbgbbybb', 'bybbgbbbrbbb', 'bbbrbbybbbgb', 'bgbbbrbbbybb', 'bbbbbbbbbbbb', '.vvvvvvvvvv.'] },
  lights: { label: 'tangled lights', felt: 'v', chart: [
    'kk........kk', '.k.kkkk..k..', '.rk...yk.k..', 'rrk..yyykk..', '.r.kk.y..k..', '..k..k...tt.',
    '.k.kkkkk.tt.', 'lk.k...kk...', 'll..k.ooo.k.', '.l..kk.o..k.', '...k..kkkk..', 'kkk.........'] },
  star: { label: 'wonky star', felt: 'r', chart: [
    '......y.....', '.....yyy....', '.....yyy....', 'yyyyyyyyyyyy', '.yyykyykyyy.', '..yyyyyyyy..',
    '..yyykkyyy..', '..yyyyyyyyy.', '.yyyyy.yyyy.', '.yyy.....yyy', 'yy........yy', '............'] },
  cane: { label: 'chewed candy cane', felt: 'g', chart: [
    '...rrccr....', '..rrccrrc...', '..cc...cc...', '.rr.....rr..', '.cc.....rr..', '........cc..',
    '.......rr...', '......cc....', '.....rr.....', '....cc......', '....rr......', '....cc......'] },
  snowman: { label: 'melting snowman', felt: 'o', chart: [
    '...kkkkk....', '...kkkkk....', '..kkkkkkk...', '...ccccc....', '..ckcckcc...', '..cccooooo..',
    '...ccccc....', '.rrrrrrrrr..', '.ccckcccrr..', 'cccccccccrr.', 'ccckccccccc.', 'tttttttttttt'] },
  sprout: { label: 'smug sprout', felt: 'y', chart: [
    '....lllll...', '..llggglll..', '.llgglllgll.', '.lglllllllg.', 'llkkllkkllgl', 'lgllllllllgl',
    'lgllkllkllgl', 'llglkkkkllll', '.lgglllllgl.', '.llllggllll.', '..llllllll..', '....bbb.....'] },
  pudding: { label: 'burnt pudding', felt: 'l', chart: [
    '.....rr.....', '...g.rr.g...', '..ggccccgg..', '...cccccccc.', '..cccccccccc', '.kccckkccckk',
    '.kkckkkkckkk', 'kkkkkkkkkkkk', 'kkbkkkkbkkkk', '.kkkkbkkkkk.', '..kkkkkkkk..', 'cccccccccccc'] },
  cat: { label: 'cat who hates the hat', felt: 'p', chart: [
    '.....c......', '....rrr.....', '...rrrrrr...', '..cccccccc..', '.oo......oo.', '.ooooooooo..',
    'oolloooolloo', 'oolkoooolkoo', 'ooooopppoooo', '.oookkkkooo.', '..oooooooo..', '...oooooo...'] },
  sock: { label: 'one lonely sock', felt: 't', chart: [
    '..cccccccc..', '..cccccccc..', '...rrrrrr...', '...yyyyyy...', '...rrrrrr...', '...yyyyyy...',
    '...rrrrrrr..', '...yyyyyyyy.', '...rrrrrrrrr', '...ccyyyyycc', '....crrrrrcc', '.....yyyyyc.'] },
  gift: { label: 'gift, contents unknown', felt: 'o', chart: [
    '..yy....yy..', '.y..y..y..y.', '..yyyyyyyy..', 'vvvvvyyvvvvv', 'vvvvvyyvvvvv', '.ppppyypppp.',
    '.plppyypplp.', '.ppppyypppp.', '.yyyyyyyyyy.', '.ppppyypppp.', '.pplpyyplpp.', '.ppppyypppp.'] },
  robin: { label: 'judgemental robin', felt: 'g', chart: [
    '............', '...bbbbb....', '..bbbbbbb...', '..bcckbbb...', 'yybckkbbbb..', '..rrrrbbbbb.',
    '..rrrrrbbbbb', '..rrrrrbbbb.', '..crrrcbbb..', '...ccccbb...', '....k.k.....', '...kk.kk....'] },
};
export const MOTIF_NAMES = Object.keys(MOTIFS);
