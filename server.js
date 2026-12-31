const http=require('http');
const SOURCE=(process.env.SOURCE||'hn').toLowerCase();
const LABEL={hn:'Hacker News',github:'GitHub',devto:'DEV Community',lobsters:'Lobsters',producthunt:'Product Hunt',huggingface:'Hugging Face Papers',reddit:'Reddit r/selfhosted'}[SOURCE]||SOURCE;
const KW=/free|open.?source|hosting|vps|cloud|ai|agent|tool|self.?host|deploy|api|llm|model|developer/i;
let cache={fetchedAt:null,items:[],error:null};
const since=()=>Date.now()-24*3600*1000;
const esc=s=>String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function j(u){const r=await fetch(u,{headers:{'User-Agent':'resource-radar-6939','Accept':'application/json'}});if(!r.ok)throw new Error(u+' HTTP '+r.status);return r.json();}
async function txt(u){const r=await fetch(u,{headers:{'User-Agent':'resource-radar-6939'}});if(!r.ok)throw new Error(u+' HTTP '+r.status);return r.text();}
function parseFeed(x){const out=[];const blocks=x.match(/<entry>[\s\S]*?<\/entry>|<item>[\s\S]*?<\/item>/g)||[];for(const b of blocks){const g=t=>{const m=b.match(new RegExp('<'+t+'[^>]*>([\\s\\S]*?)<\\/'+t+'>'));return m?m[1].replace(/<!\[CDATA\[|\]\]>/g,'').trim():'';};let link=g('link');const lm=b.match(/<link[^>]*href="([^"]+)"/);if(lm)link=lm[1];out.push({name:g('title'),url:link,desc:g('summary')||g('description'),date:g('updated')||g('published')||g('pubDate')});}return out;}
async function load(){
 const s=since(),iso=new Date(s).toISOString();let items=[];
 if(SOURCE==='hn'){for(const k of ['free hosting','free tier','open source AI','self-hosted','agent skills']){const d=await j('https://hn.algolia.com/api/v1/search_by_date?query='+encodeURIComponent(k)+'&tags=story&hitsPerPage=20&numericFilters='+encodeURIComponent('created_at_i>'+Math.floor(s/1000)));for(const h of d.hits||[])if(h.title)items.push({name:h.title,url:h.url||('https://news.ycombinator.com/item?id='+h.objectID),desc:'points '+(h.points||0)+' · comments '+(h.num_comments||0),date:h.created_at});}}
 else if(SOURCE==='github'){for(const k of ['free hosting','self-hosted','agent skills','free tier']){const q=k+' pushed:>='+iso.slice(0,10);const d=await j('https://api.github.com/search/repositories?q='+encodeURIComponent(q)+'&sort=updated&order=desc&per_page=15');for(const r of d.items||[])items.push({name:r.full_name,url:r.html_url,desc:(r.description||'')+' ★'+r.stargazers_count,date:r.pushed_at});}}
 else if(SOURCE==='devto'){const d=await j('https://dev.to/api/articles?per_page=100&top=1');items=d.map(a=>({name:a.title,url:a.url,desc:(a.description||'')+' ♥'+(a.positive_reactions_count||0),date:a.published_at}));}
 else if(SOURCE==='lobsters'){const d=await j('https://lobste.rs/newest.json');items=d.map(a=>({name:a.title,url:a.url||a.short_id_url,desc:(a.tags||[]).join(', ')+' · score '+a.score,date:a.created_at}));}
 else if(SOURCE==='producthunt'){items=parseFeed(await txt('https://www.producthunt.com/feed'));}
 else if(SOURCE==='reddit'){items=parseFeed(await txt('https://www.reddit.com/r/selfhosted/new/.rss?limit=50'));}
 else if(SOURCE==='huggingface'){const d=await j('https://huggingface.co/api/daily_papers');items=(Array.isArray(d)?d:[]).map(p=>{const q=p.paper||p;return{name:q.title,url:'https://huggingface.co/papers/'+q.id,desc:(q.summary||'').slice(0,220),date:p.publishedAt||q.publishedAt};});}
 else throw new Error('unknown SOURCE '+SOURCE);
 items=items.filter(x=>x.name&&x.url&&Date.parse(x.date)>=s);
 const hit=items.filter(x=>KW.test(x.name+' '+x.desc));
 if(hit.length>=5)items=hit;
 items=[...new Map(items.map(x=>[x.url,x])).values()].sort((a,b)=>Date.parse(b.date)-Date.parse(a.date)).slice(0,60);
 return items;
}
async function refresh(){try{const items=await load();cache={fetchedAt:new Date().toISOString(),items,error:null};}catch(e){cache={fetchedAt:new Date().toISOString(),items:cache.items,error:String(e.message||e)};}console.log('refreshed',SOURCE,cache.fetchedAt,cache.items.length,cache.error||'');}
refresh();setInterval(refresh,30*60*1000);
function page(){const rows=cache.items.map(x=>'<li><a href="'+esc(x.url)+'" target="_blank" rel="noopener">'+esc(x.name)+'</a><p>'+esc(x.desc)+'</p><time>'+esc(x.date)+'</time></li>').join('');return '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>资源雷达 · '+esc(LABEL)+'</title><style>body{font-family:system-ui,sans-serif;max-width:900px;margin:40px auto;padding:0 20px;background:#0b1220;color:#e5e7eb}a{color:#7dd3fc}li{margin:18px 0}p{color:#cbd5e1}time{color:#94a3b8;font-size:13px}</style></head><body><h1>资源雷达 · '+esc(LABEL)+'</h1><p>单一来源：'+esc(LABEL)+' · 仅最近 24 小时 · 条目数：<b id="count">'+cache.items.length+'</b> · 更新时间：<time id="updated">'+esc(cache.fetchedAt||'加载中')+'</time></p><p>健康检查：<a href="/health">/health</a>'+(cache.error?' · 上次抓取错误：'+esc(cache.error):'')+'</p><ol>'+rows+'</ol></body></html>';}
http.createServer(async(req,res)=>{
 if(!cache.fetchedAt)await refresh();
 if(req.url.startsWith('/health')){res.writeHead(cache.error&&!cache.items.length?502:200,{'Content-Type':'application/json; charset=utf-8'});return res.end(JSON.stringify({ok:!!cache.items.length,source:SOURCE,label:LABEL,windowHours:24,count:cache.items.length,updatedAt:cache.fetchedAt,error:cache.error}));}
 if(req.url.startsWith('/api/')){res.writeHead(200,{'Content-Type':'application/json; charset=utf-8'});return res.end(JSON.stringify({source:SOURCE,count:cache.items.length,updatedAt:cache.fetchedAt,items:cache.items}));}
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(page());
}).listen(process.env.PORT||3000,'0.0.0.0',()=>console.log('listening',SOURCE,process.env.PORT||3000));
