const http=require('http'),fs=require('fs'),path=require('path');
const KW=['free vps','free hosting','no credit card','free tier','agent skills'];
let cache={fetchedAt:null,items:[]};
async function refresh(){
 const items=[];
 for(const k of KW){
  try{const d=await(await fetch('https://hn.algolia.com/api/v1/search_by_date?query='+encodeURIComponent(k)+'&tags=story&hitsPerPage=5')).json();for(const h of d.hits||[])if(h.title)items.push({name:h.title,url:h.url||('https://news.ycombinator.com/item?id='+h.objectID),source:'Hacker News',keyword:k,desc:h.created_at})}catch(e){console.error('HN',k,e.message)}
  try{const d=await(await fetch('https://api.github.com/search/repositories?q='+encodeURIComponent(k)+'&sort=updated&order=desc&per_page=5',{headers:{'User-Agent':'free-resource-finder'}})).json();for(const x of d.items||[])items.push({name:x.full_name,url:x.html_url,source:'GitHub',keyword:k,desc:(x.description||'')+' stars '+x.stargazers_count+' updated '+x.updated_at})}catch(e){console.error('GitHub',k,e.message)}
 }
 cache={fetchedAt:new Date().toISOString(),items:[...new Map(items.map(x=>[x.url,x])).values()]};
 console.log('refreshed',cache.fetchedAt,cache.items.length);
}
refresh();setInterval(refresh,30*60*1000);
const html=()=>fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
http.createServer(async(req,res)=>{
 if(req.url.startsWith('/api/resources')){if(!cache.fetchedAt)await refresh();res.writeHead(200,{'Content-Type':'application/json; charset=utf-8'});return res.end(JSON.stringify(cache))}
 if(req.url.startsWith('/health')){res.writeHead(200,{'Content-Type':'application/json'});return res.end(JSON.stringify({ok:true,fetchedAt:cache.fetchedAt,count:cache.items.length}))}
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(html());
}).listen(process.env.PORT||3000,'0.0.0.0',()=>console.log('listening',process.env.PORT||3000));
