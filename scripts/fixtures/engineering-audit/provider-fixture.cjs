// LOCAL QA ONLY. Never load into production. No live providers are contacted.
const assert = require('node:assert/strict');
assert.equal(process.env.FUNCTIONS_EMULATOR, 'true', 'This fixture only runs in the Functions emulator');
assert.match(process.env.GCLOUD_PROJECT || '', /^demo-[a-z0-9-]+$/, 'A demo project is required');
assert.match(process.env.FIRESTORE_EMULATOR_HOST || '', /^127\.0\.0\.1:\d+$/, 'A loopback Firestore emulator is required');
if(process.env.FUNCTIONS_EMULATOR==='true')process.env.CHANNEL3_VISUAL_SEARCH_ENABLED='true';
const fs=require('node:fs'),path=require('node:path'),Module=require('node:module');
const root=process.env.AURA_ENGINEERING_QA_DIR||'/tmp/aura-engineering-audit-2026-12-06';const realLoad=Module._load,realFetch=globalThis.fetch;
const log=(kind,data={})=>fs.appendFileSync(path.join(root,'provider-events.jsonl'),JSON.stringify({kind,...data,at:Date.now()})+'\n');
const json=body=>new Response(JSON.stringify(body),{status:200,headers:{'content-type':'application/json'}});
const products=[['fixture-brown-jacket','Brown Utility Jacket','Jackets','outerwear','Chocolate','aura-fixture-jacket.png',119],['fixture-brown-shoes','Brown Leather Loafers','Loafers','footwear','Brown','aura-fixture-shoe.png',89],['fixture-black-trousers','Black Straight Trousers','Trousers','bottoms','Black','aura-fixture-bottom.png',65]];
function product(p,params){const size=params?.get('option_size')||params?.get('option_Size')||'L';return {id:p[0],title:p[1],gender:'male',age:'adult',brands:[{name:'AURA Fixture'}],category:{title:p[2]},structured_attributes:{color:[p[4]],material:['cotton'],fit:['regular'],style:['casual'],season:['fall','winter'],occasion:['casual']},variants:{selected:[{name:'Color',label:p[4]},{name:'Size',label:size}],options:[{name:'Size',values:[{label:size,exists:true,available:'InStock'}]}]},offers:[{id:'fixture-offer',domain:'fixture.example',url:'https://fixture.example/products/'+p[0],price:{price:p[6],currency:'USD'},availability:'InStock',condition:'new'}],images:[{url:'https://cdn.trychannel3.com/'+p[5],kind:'original',shot_type:'flat_lay'}]};}
Module._load=function(id,parent,main){const out=realLoad.apply(this,arguments);const resolved=(()=>{try{return Module._resolveFilename(id,parent);}catch{return '';}})();
 if(process.env.FUNCTIONS_EMULATOR==='true' && /channel3Usage\.js$/.test(resolved) && !out.__fixture){out.__fixture=true;out.reserveChannel3Request=async operation=>{log('reservation',{operation,liveCredits:0});return true;};}
 if(process.env.FUNCTIONS_EMULATOR==='true' && /channel3Provider\.js$/.test(resolved) && !out.__fixture){out.__fixture=true;const original=out.normalizeChannel3ShoppingProduct;out.normalizeChannel3ShoppingProduct=async(...args)=>{const p=await original(...args);if(p)p.imageUrl='http://127.0.0.1:18088/'+(products.find(v=>v[0]===p.providerProductId)?.[5]||'aura-fixture-jacket.png');return p;};}
 if(process.env.FUNCTIONS_EMULATOR==='true' && /channel3Primary\.js$/.test(resolved) && !out.__fixture){out.__fixture=true;const original=out.lookupChannel3;out.lookupChannel3=async(...args)=>{const product=await original(...args);return product?JSON.parse(JSON.stringify(product).replaceAll('https://cdn.trychannel3.com/','http://127.0.0.1:18088/')):product;};}

 return out;
};
const dns=require('node:dns/promises'),lookup=dns.lookup;dns.lookup=async function(host,...args){if(host==='api.trychannel3.com'||host==='cdn.trychannel3.com'||host==='fixture.example')return args[0]?.all?[{address:'93.184.216.34',family:4}]:{address:'93.184.216.34',family:4};return lookup.call(this,host,...args);};
globalThis.fetch=async(input,init={})=>{const u=new URL(typeof input==='string'?input:input instanceof URL?input.href:input.url);
 if(u.hostname==='api.trychannel3.com'){log('channel3_fixture',{path:u.pathname,method:init.method||'GET'});if(u.pathname==='/v1/lookup'){let body={};try{body=JSON.parse(init.body||'{}');}catch{}const p=products.find(p=>String(body.url||'').includes('/'+p[0]));return p?json({product:product(p,new URL(body.url).searchParams)}):new Response('{}',{status:404});}if(u.pathname==='/v1/search'||u.pathname==='/v1/image-search'){let body={};try{body=JSON.parse(init.body||'{}');}catch{}const q=String(body.query||'').toLowerCase();let selected=products.filter(p=>/shoe|loafer|footwear/.test(q)?p[3]==='footwear':/trouser|pant|bottom/.test(q)?p[3]==='bottoms':/jacket|coat|outerwear/.test(q)?p[3]==='outerwear':true);return json({products:selected.map(p=>product(p,u.searchParams))});}const p=products.find(p=>u.pathname.endsWith('/'+p[0]));return p?json(product(p,u.searchParams)):new Response('{}',{status:404});}
 if(u.hostname==='cdn.trychannel3.com'){const name=path.basename(u.pathname);return new Response(fs.readFileSync(path.join(__dirname,'images',name)),{headers:{'content-type':'image/png'}});}
 if(/openai|serpapi/i.test(u.hostname)){log('blocked_model',{host:u.hostname});return new Response(JSON.stringify({error:{message:'Fixture mode: external calls are disabled'}}),{status:503,headers:{'content-type':'application/json'}});}
 if(process.env.FUNCTIONS_EMULATOR==='true' && !['localhost','127.0.0.1','::1'].includes(u.hostname)){log('blocked_external',{host:u.hostname});throw new Error('External request blocked by local wishlist fixture harness');}
 return realFetch(input,init);
};
// Block alternate HTTPS transports from contacting providers too.
const https=require('node:https'),request=https.request;https.request=function(...args){const host=typeof args[0]==='string'?new URL(args[0]).hostname:args[0] instanceof URL?args[0].hostname:args[0]?.hostname||args[0]?.host||'';if(/openai|trychannel3|serpapi/.test(host)){log('blocked_https',{host});throw new Error('External provider HTTPS blocked');}return request.apply(this,args);};
