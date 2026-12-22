# Shared page shell for the 五元 mini games: tokens, layout, element data and helpers.
import sys, json, pathlib

CSS = r"""
:root{color-scheme:light dark;
  --bg:light-dark(#EAF1EE,#0F1715);--surface:light-dark(#FFFFFF,#17221F);--sunk:light-dark(#F3F7F5,#121C19);
  --ink:light-dark(#1B2925,#E3EDE9);--muted:light-dark(#5A6B66,#93A6A0);--line:light-dark(#C9D6D1,#2F3E39);--line2:light-dark(#8FA39C,#4F625C);
  --accent:light-dark(#2C7A67,#5CC2A6);--soft:light-dark(#D7ECE5,#1E3A32);--warn:light-dark(#B4432C,#F08A70);
  --clash:light-dark(#7A5BA8,#B59BE0);--gold:#E0A92E;--cell:light-dark(#FBFCFB,#1B2723);
  --wall:light-dark(#61706A,#33433D);--wall2:light-dark(#4E5C57,#26332E);--bare:light-dark(#EFE6D6,#3A3328);
  --display:"LXGW WenKai TC","Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif;
  --body:"Noto Sans TC","PingFang TC","Microsoft JhengHei",system-ui,sans-serif}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}
[hidden]{display:none!important}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.6 var(--body);overflow-x:clip;
  padding:max(20px,env(safe-area-inset-top,0px)) max(16px,env(safe-area-inset-right,0px)) max(40px,env(safe-area-inset-bottom,0px)) max(16px,env(safe-area-inset-left,0px))}
.wrap{max-width:1120px;margin:0 auto;display:flex;flex-direction:column;gap:18px}
header{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:14px}
h1{font-family:var(--display);font-size:clamp(32px,6vw,44px);line-height:1.05;margin:0;letter-spacing:.04em}
.sub{margin:4px 0 0;color:var(--muted)}
.grid{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);gap:20px;align-items:start}
@media(max-width:860px){.grid{grid-template-columns:minmax(0,1fr)}}
.panel{background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:20px;display:flex;flex-direction:column;gap:16px}
.qhead{display:flex;justify-content:space-between;align-items:baseline;gap:12px;flex-wrap:wrap}
.qhead h2{font-family:var(--display);font-size:26px;margin:0;line-height:1.2}
.qhead span{color:var(--muted);font-size:14px;font-variant-numeric:tabular-nums}
.seg{display:flex;background:var(--sunk);border-radius:12px;padding:3px;gap:2px;width:max-content;max-width:100%;flex-wrap:wrap}
.seg button{font:inherit;font-size:15px;min-height:40px;padding:6px 14px;border:0;border-radius:9px;background:transparent;color:var(--ink);cursor:pointer}
.seg button[aria-pressed=true]{background:var(--accent);color:var(--surface)}
.stage{background:var(--sunk);border-radius:12px;padding:clamp(8px,2.5vw,18px)}
.tok{border-radius:50%;display:grid;place-items:center;flex:none;font-family:var(--display);font-weight:700;line-height:1;
  box-shadow:inset 0 0 0 1px rgba(0,0,0,.08),inset 0 -3px 0 rgba(0,0,0,.14)}
.actions{display:flex;gap:8px;flex-wrap:wrap}
.btn{font:inherit;font-size:15px;min-height:44px;border:1px solid var(--line);background:var(--surface);color:var(--ink);border-radius:10px;padding:8px 16px;cursor:pointer}
.btn.primary{background:var(--accent);border-color:var(--accent);color:var(--surface)}
.btn:disabled{opacity:.45;cursor:default}
:is(.btn,.seg button):focus-visible{outline:3px solid var(--accent);outline-offset:2px}
.msg{min-height:1.6em;margin:0;text-align:center;color:var(--muted)}
.msg.bad{color:var(--warn)}.msg.good{color:var(--accent);font-weight:500}
aside h3{font-family:var(--display);font-size:20px;margin:0}
aside p,aside li{margin:0;color:var(--muted);font-size:15px}
aside ul{margin:0;padding-left:1.2em;display:flex;flex-direction:column;gap:6px}
aside li b{color:var(--ink)}
kbd{font:13px var(--body);border:1px solid var(--line);border-bottom-width:2px;border-radius:5px;padding:0 5px;background:var(--surface);color:var(--ink)}
@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
"""

JS = r"""
const E={sun:{n:'太陽',g:'日',c:'#F2B33D',f:'#3A2600'},rain:{n:'雨',g:'雨',c:'#4C8FD6',f:'#fff'},
  forest:{n:'森林',g:'林',c:'#3B8F55',f:'#fff'},earth:{n:'大地',g:'土',c:'#946A42',f:'#fff'},
  sea:{n:'海洋',g:'海',c:'#1E6A86',f:'#fff'},cloud:{n:'雲',g:'雲',c:'#C9D6E0',f:'#24323C'},
  rainbow:{n:'彩虹',g:'虹',c:'linear-gradient(135deg,#F07A6A,#F2C14E,#6CC08B,#5A9BE0,#9B6BD6)',f:'#fff'},
  mud:{n:'泥土',g:'泥',c:'#6E4B32',f:'#fff'},mountain:{n:'山',g:'山',c:'#6F7F78',f:'#fff'},
  flower:{n:'花',g:'花',c:'#E07AA5',f:'#fff'},desert:{n:'沙漠',g:'漠',c:'#DDB377',f:'#3D2A10'},
  island:{n:'島嶼',g:'島',c:'#4FA89A',f:'#fff'},mushroom:{n:'蘑菇',g:'菇',c:'#B5543F',f:'#fff'},
  river:{n:'河流',g:'河',c:'#3BA3C9',f:'#fff'},fire:{n:'火',g:'火',c:'#E2582E',f:'#fff'},
  thunder:{n:'雷',g:'雷',c:'#5B5F9E',f:'#fff'},snow:{n:'雪',g:'雪',c:'#F1F6F9',f:'#2B3A44'},
  garden:{n:'花園',g:'園',c:'#7DB65A',f:'#fff'},ash:{n:'灰燼',g:'燼',c:'#55504C',f:'#fff'},
  sprout:{n:'新芽',g:'芽',c:'#8CCB5E',f:'#1F3510'},oasis:{n:'綠洲',g:'洲',c:'#2FA88A',f:'#fff'},
  butterfly:{n:'蝴蝶',g:'蝶',c:'#9B6BD6',f:'#fff'}};
const ORDER=Object.keys(E),BASE=['sun','rain','forest','earth','sea'],CYC=['sun','sea','rain','earth','forest'];
const RAW=[['sun','sea','cloud'],['sun','rain','rainbow'],['rain','earth','mud'],['forest','earth','mountain'],
  ['sun','forest','flower'],['sun','earth','desert'],['sea','earth','island'],['rain','forest','mushroom'],
  ['rain','rain','river'],['sun','sun','fire'],['cloud','rain','thunder'],['cloud','mountain','snow'],
  ['mud','flower','garden'],['fire','forest','ash'],['ash','rain','sprout'],['river','desert','oasis'],
  ['snow','sun','river'],['rainbow','flower','butterfly'],['sprout','sun','forest'],['thunder','forest','fire']];
const RX={};RAW.forEach(([a,b,r])=>{if(!RX[a+'+'+b]){RX[a+'+'+b]=r;RX[b+'+'+a]=r}});
const react=(a,b)=>RX[a+'+'+b]||null;
const FIRST={};RAW.forEach(r=>{if(!FIRST[r[2]])FIRST[r[2]]=r});
const comp=id=>BASE.includes(id)?[id]:[...comp(FIRST[id][0]),...comp(FIRST[id][1])];
const N=id=>E[id].n;
const tok=(id,cls='',st='')=>`<span class="tok ${cls}" style="background:${E[id].c};color:${E[id].f};${st}">${E[id].g}</span>`;
function rng(seed){let a=seed>>>0;const f=()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
  return {f,int:(lo,hi)=>lo+Math.floor(f()*(hi-lo+1)),pick:a=>a[Math.floor(f()*a.length)],
    shuf:a=>{const b=[...a];for(let i=b.length-1;i>0;i--){const j=Math.floor(f()*(i+1));[b[i],b[j]]=[b[j],b[i]]}return b}}}
const newSeed=()=>(Math.random()*4294967296>>>0).toString(36);
const $=id=>document.getElementById(id);
const store={get(k,d){try{const v=localStorage.getItem(k);return v===null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
function nb4(n,i){const r=Math.floor(i/n),c=i%n,o=[];if(r>0)o.push(i-n);if(r<n-1)o.push(i+n);if(c>0)o.push(i-1);if(c<n-1)o.push(i+1);return o}
"""

def build(out, title, sub, comment, tiers, main, aside, css, js):
    tierbtn = ''.join(f'<button data-t="{k}">{v}</button>' for k, v in tiers)
    html = f"""<!DOCTYPE html>
<html lang="zh-Hant">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{title}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=LXGW+WenKai+TC:wght@400;700&family=Noto+Sans+TC:wght@400;500;700&display=swap">
<style>
/* {comment} */
{CSS}
{css}
</style>
</head>
<body>
<div class="wrap">
  <header>
    <div><h1>{title}</h1><p class="sub">{sub}</p></div>
    <div class="seg" id="tiers" role="group" aria-label="難度">{tierbtn}</div>
  </header>
  <div class="grid">
    <main class="panel">{main}</main>
    <aside class="panel">{aside}</aside>
  </div>
</div>
<script>
{{
{JS}
{js}
}}
</script>
</body>
</html>
"""
    pathlib.Path(out).parent.mkdir(parents=True, exist_ok=True)
    pathlib.Path(out).write_text(html, encoding='utf-8')
    return out
