const H = require('./server-setup.cjs');
const R = H.req('lib/games/runner3d'), M = H.req('lib/games/maze3d'), S = H.req('lib/games/starfield'), G = H.req('lib/games/rng');
const D=H.req('data/gamesData'), GU=H.req('lib/games/guides'); let fail=0; const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n); if(!c)fail++;};
for (const id of ['runner','maze','starstrike']) { const g=D.GAMES.find(x=>x.id===id); const gu=GU.GUIDES.find(x=>x.id===id); if(!g||!gu||g.group!=='threed'||!gu.tips.length) { console.log('FAIL registered '+id); fail++; } }
console.log('registered 3D games have catalogue entries and guides');
// maze: every open cell reachable; goal reachable from start (BFS), many seeds & sizes
for (let seed=1; seed<=40; seed++) for (const n of [4,5,7,10]) {
  const m=M.generateMaze(n,G.mulberry32(seed)), seen=new Set(['1,1']), q=[[1,1]];
  while(q.length){const [x,y]=q.pop(); for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){const k=(x+a)+','+(y+b); if(!seen.has(k)&&!M.solid(m,x+a+.5,y+b+.5)){seen.add(k);q.push([x+a,y+b]);}}}
  let open=0; for(let i=0;i<m.grid.length;i++) if(!m.grid[i]) open++;
  if (seen.size!==open || !seen.has((m.size-2)+','+(m.size-2))) { ok('maze connected seed '+seed+' n '+n,false); }
}
ok('maze connected (160 mazes)', fail===0);
const m=M.generateMaze(6,G.mulberry32(3)); const w=M.startWalker();
for(let i=0;i<2000;i++) M.walk(m,w,1,i%7===0?1:0,0.016);
ok('walker never inside a wall', !M.solid(m,w.x,w.y));
ok('ray hits within maze', M.castRay(m,1.5,1.5,0.3).dist>0 && M.castRay(m,1.5,1.5,0.3).dist<m.size*1.5);
ok('ray axis-aligned does not hang', isFinite(M.castRay(m,1.5,1.5,0).dist) && isFinite(M.castRay(m,1.5,1.5,Math.PI/2).dist));
// runner: idle in the middle lane must eventually crash; moving lanes extends; coins score
const rng=G.mulberry32(5); let s=R.newRun(), n=0; while(!s.over && n<20000){R.step(s,0.016,rng);n++;}
ok('idle run ends', s.over);
s=R.newRun(); const r2=G.mulberry32(9); let coin=false; for(let i=0;i<4000&&!s.over;i++){ const rows=s.objs.filter(o=>o.z>R.PZ-0.5&&o.kind==='wall'); if(rows.length){ const z0=Math.min(...rows.map(o=>o.z)); const row=rows.filter(o=>Math.abs(o.z-z0)<0.5); const free=[-1,0,1].filter(l=>!row.some(o=>o.lane===l)); if(z0<R.PZ+16&&row.some(o=>o.lane===s.lane)){ const t=free.sort((a,b)=>Math.abs(a-s.lane)-Math.abs(b-s.lane))[0]; R.moveLane(s,t>s.lane?1:-1);} } if(s.objs.some(o=>o.kind==='low'&&o.z>R.PZ&&o.z<R.PZ+4)) R.jump(s); if(R.step(s,0.016,r2).includes('coin')) coin=true; }
ok('a simple bot survives far longer than idle and sees coins', R.runScore(s)>200 && coin);
// starfield
const rs=G.mulberry32(2); let st=S.newStar(); for(let i=0;i<600;i++) S.step(st,0.016,rs);
ok('rocks spawn', st.rocks.length>0 || st.hull<3);
st=S.newStar(); st.rocks.push({x:0,y:0,z:30,r:1,hp:1,spin:0}); const p=S.project(st.rocks[0]);
ok('shot at a rock kills it', S.fire(st,p.sx,p.sy)==='kill' && st.rocks.length===0 && st.score>0);
st=S.newStar(); st.rocks.push({x:0,y:0,z:30,r:1,hp:1,spin:0}); ok('miss does nothing', S.fire(st,5,5)===null && st.rocks.length===1);
st=S.newStar(); st.rocks.push({x:0,y:0,z:1.5,r:1,hp:1,spin:0}); st.spawnT=99; let e=S.step(st,0.016,rs); ok('rock reaching you costs hull', e.includes('damage') && st.hull===2);
st.hull=1; st.rocks.push({x:0,y:0,z:1.5,r:1,hp:1,spin:0}); e=S.step(st,0.016,rs); ok('hull zero ends game', st.over && e.includes('over'));

// the shortest route exists and a bot that follows it with the real walking physics reaches the goal on every maze
for (const n of [4,6,8,10]) for (let seed=1; seed<=12; seed++) {
  const m=M.generateMaze(n,G.mulberry32(seed*7+n)); const steps=M.shortestPath(m);
  if (!(steps>0)) { ok('shortestPath positive',false); continue; }
  // path by BFS parents
  const size=m.size, goal=(size-2)*size+(size-2), start=size+1, par=new Map([[start,-1]]), q=[start];
  for(let i=0;i<q.length;i++){const c=q[i]; for(const d of [1,-1,size,-size]){const nx=c+d; if(nx>=0&&nx<m.grid.length&&!m.grid[nx]&&!par.has(nx)&&!((d===1&&(c+1)%size===0)||(d===-1&&c%size===0))){par.set(nx,c);q.push(nx);}}}
  const route=[]; for(let c=goal;c!==-1;c=par.get(c)) route.unshift(c);
  const w=M.startWalker(); let idx=1, t=0, reached=false;
  while(t<400){ if(M.atGoal(m,w)){reached=true;break;} while(idx<route.length-1 && Math.hypot((route[idx]%size+.5)-w.x,(Math.floor(route[idx]/size)+.5)-w.y)<0.35) idx++;
    const tx=(route[idx]%size)+.5, ty=Math.floor(route[idx]/size)+.5; let da=Math.atan2(ty-w.y,tx-w.x)-w.a; da=Math.atan2(Math.sin(da),Math.cos(da));
    M.walk(m,w,Math.abs(da)<0.5?1:0,Math.abs(da)<0.05?0:Math.sign(da),0.016); t+=0.016; }
  if(!reached) ok('bot reaches goal n='+n+' seed '+seed,false);
  const par2=M.parSeconds(steps); if(!(par2>=8)||M.starsFor(par2,par2)!==3||M.starsFor(par2*1.5,par2)!==2||M.starsFor(par2*3,par2)!==1) ok('par/stars',false);
}
ok('walking bot reaches the goal on 48 mazes, par and stars consistent', fail===0);
const u=M.castRay(m,1.5,1.5,0.3); ok('ray reports wall position 0..1', u.u>=0&&u.u<=1);
// star strike: combo, gold repair, miss resets
let sx=S.newStar(); for(let i=0;i<3;i++){ sx.rocks.push({x:0,y:0,z:30-i,r:1,hp:1,spin:0}); } sx.t=1; S.fire(sx,160,210); sx.cool=0; sx.t=1.5; const before=sx.score; S.fire(sx,160,210); sx.cool=0;
ok('quick second kill builds a combo', sx.combo===2 && sx.score-before>10);
sx=S.newStar(); sx.hull=1; sx.rocks.push({x:0,y:0,z:30,r:1,hp:1,spin:0,gold:true}); const pe=S.project(sx.rocks[0]); ok('gold rock repairs hull', S.fire(sx,pe.sx,pe.sy)==='heal' && sx.hull===2 && sx.score>=50);
sx=S.newStar(); sx.combo=3; S.fire(sx,5,5); ok('a miss resets the combo', sx.combo===0);
sx=S.newStar(); sx.spawnT=99; sx.rocks.push({x:0,y:0,z:1.5,r:1,hp:1,spin:0,gold:true}); S.step(sx,0.016,rs); ok('gold rock reaching you is harmless', sx.hull===3 && sx.rocks.length===0);
console.log(fail?'games3d FAILED':'games3d ok'); if (fail) process.exit(1);

(async () => {
  global.fetch = async () => { throw new Error('offline'); };
  const E = H.req('utils/chatEngine/index'); const mem = () => ({ interactionCount: 0, lastTopic: 'GREETINGS', userContext: {}, conversationHistory: [], sessionId: 't' });
  let f2 = 0; const ok2 = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) f2++; };
  for (const q of ['any new games', 'new games', 'do you have 3d games', 'any 3d games', 'are there new games on the site']) {
    const r = await E.processChatQuery(q, 'standard', mem(), { path: '/games' });
    ok2('chat knows the 3D games: ' + q, /Neon Run/.test(r.reply) && /Maze Run/.test(r.reply) && /Star Strike/.test(r.reply));
  }
  const w = await E.processChatQuery("what's new", 'standard', mem(), { path: '/' });
  // The reply lists only the newest few entries, so check the full list the assistant draws from, and that the reply itself is the changelog.
  ok2('what is new mentions the 3D games', /3D games/.test(H.req('utils/chatEngine/siteKnowledge').CHANGELOG.map((c) => c.title + ' ' + c.detail).join(' ')) && /Recently added/.test(w.reply));
  for (const q of ['play maze', 'play neon run', 'play star strike']) { const r = await E.processChatQuery(q, 'standard', mem(), { path: '/' }); ok2('opens: ' + q, /CMD:navigate|Opening/.test(r.reply + JSON.stringify(r.command || '')) ); }
  process.exit(f2 ? 1 : 0);
})();
