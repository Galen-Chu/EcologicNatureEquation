// core rules for 五元合流, shared by the page and the test bot
function CORE(){
const ORDER=['sun','rain','forest','earth','sea','cloud','rainbow','mud','mountain','flower','desert','island','mushroom','river','fire','thunder','snow','garden','ash','sprout','oasis','butterfly'];
const BASE=['sun','rain','forest','earth','sea'];
const RAW=[['sun','sea','cloud'],['sun','rain','rainbow'],['rain','earth','mud'],['forest','earth','mountain'],
  ['sun','forest','flower'],['sun','earth','desert'],['sea','earth','island'],['rain','forest','mushroom'],
  ['rain','rain','river'],['sun','sun','fire'],['cloud','rain','thunder'],['cloud','mountain','snow'],
  ['mud','flower','garden'],['fire','forest','ash'],['ash','rain','sprout'],['river','desert','oasis'],
  ['snow','sun','river'],['rainbow','flower','butterfly'],['sprout','sun','forest'],['thunder','forest','fire']];
const RX={};RAW.forEach(([a,b,r])=>{RX[a+'+'+b]=RX[b+'+'+a]=r});
const react=(a,b)=>RX[a+'+'+b]||null;
const FIRST={};RAW.forEach(r=>{if(!FIRST[r[2]])FIRST[r[2]]=r});
const comp=id=>BASE.includes(id)?[id]:[...comp(FIRST[id][0]),...comp(FIRST[id][1])];
// elements with no further recipe are harvested as soon as they appear
const HARVEST=ORDER.filter(x=>!BASE.includes(x)&&!RAW.some(r=>r[0]===x||r[1]===x));
const value=id=>comp(id).length;
function rng(seed){let a=seed>>>0;return ()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
// game state: {n, cells:[{id,e}|null], next, score, harvested:{}, nid, rand}
function newGame(n,seed){const g={n,cells:Array(n*n).fill(null),score:0,harvested:{},nid:1,rand:rng(seed),moves:0};
  g.next=pickSpawn(g);spawn(g);spawn(g);return g}
function pickSpawn(g){return BASE[Math.floor(g.rand()*BASE.length)]}
function spawn(g){const empty=g.cells.map((c,i)=>c?-1:i).filter(i=>i>=0);if(!empty.length)return -1;
  const i=empty[Math.floor(g.rand()*empty.length)];g.cells[i]={id:g.nid++,e:g.next,born:true};g.next=pickSpawn(g);return i}
const DIRS=[[-1,0],[1,0],[0,-1],[0,1]]; // up down left right
function lines(n,d){const [dr,dc]=DIRS[d],out=[];
  for(let k=0;k<n;k++){const L=[];for(let s=0;s<n;s++){
    let r,c;if(dr){r=dr<0?s:n-1-s;c=k}else{c=dc<0?s:n-1-s;r=k}L.push(r*n+c)}out.push(L)}return out}
// slide; returns {moved, events:[{type,from,to,id,e}], gained, harvest:[{i,e}]} without spawning
function slide(g,d){
  const n=g.n,cells=g.cells.map(c=>c&&{id:c.id,e:c.e}),ev=[];let moved=false,gained=0;
  for(const L of lines(n,d)){
    const tiles=L.map(i=>cells[i]).filter(Boolean),res=[];
    for(const t of tiles){const last=res[res.length-1],r=last&&!last.m&&react(last.e,t.e);
      if(r){last.newId=g.nid++;ev.push({type:'merge',id:t.id,into:last.id,e:r,a:last.e,b:t.e,newId:last.newId});last.e=r;last.m=true;gained+=value(r)}
      else res.push({...t})}
    L.forEach((i,k)=>{const t=res[k];const before=cells[i];
      if(t&&(!before||before.id!==t.id))moved=true;cells[i]=t?{id:t.id,e:t.e,m:t.m,newId:t.newId}:null});
    if(tiles.length!==res.length)moved=true;
  }
  const harvest=[];cells.forEach((c,i)=>{if(c&&HARVEST.includes(c.e)){harvest.push({i,e:c.e,id:c.id});gained+=value(c.e)*10}});
  return {moved,cells,ev,gained,harvest};
}
function apply(g,d){const s=slide(g,d);if(!s.moved)return null;
  g.cells=s.cells.map(c=>c&&{id:c.newId||c.id,e:c.e,merged:!!c.m});
  for(const h of s.harvest){g.harvested[h.e]=(g.harvested[h.e]||0)+1;g.cells[h.i]=null}
  g.score+=s.gained;g.moves++;const sp=spawn(g);return {...s,spawned:sp}}
function canMove(g){for(let d=0;d<4;d++)if(slide(g,d).moved)return true;return false}
function clone(g){return {...g,cells:g.cells.map(c=>c&&{...c}),harvested:{...g.harvested},rand:g.rand}}
return {ORDER,BASE,RAW,react,comp,HARVEST,value,newGame,apply,slide,canMove,clone,lines,DIRS,rng};
}
if(typeof module!=='undefined')module.exports=CORE;
