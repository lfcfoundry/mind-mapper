(function(){
var VERSION='__TESTER_VERSION__';
var SIZES=[1000,10000,25000,50000,100000], ON={1000:1,10000:1,50000:1};
var SHAPES={wide:'Wide (many branches)',deep:'Deep (long chains)',balanced:'Balanced tree',crosslinks:'Wide with cross links'};
var shape='crosslinks', running=false, results=[], stopFlag=false;
var $=function(i){return document.getElementById(i)};
var cv=$('map'); cv.setPointerCapture=function(){}; cv.releasePointerCapture=function(){};
function gen(sh,n){var nodes=[{id:'r',parentId:null,order:0,label:'Root'}],rel=[],kids={};
 for(var i=1;i<n;i++){var p;
  if(sh==='deep')p=(i===1||i%50===0)?'r':'n'+(i-1);
  else if(sh==='balanced')p=i===1?'r':'n'+Math.max(1,i>>1);
  else p=i<=40?'r':'n'+(1+(i%40));
  var o=kids[p]||0;kids[p]=o+1;nodes.push({id:'n'+i,parentId:p,order:o,label:'Topic '+i});}
 if(sh==='crosslinks')for(var j=1;j+7<n&&rel.length<n/4;j+=4)rel.push({id:'x'+j,sourceId:'n'+j,targetId:'n'+(j+7),label:'related',direction:'directed'});
 return JSON.stringify({format:'lfcfoundry.mindmap',schemaVersion:1,document:{id:'d',title:sh+n,rootId:'r',nodes:nodes,relationships:rel}});}
var css=document.createElement('style');css.textContent=
'#lmt{position:fixed;right:10px;bottom:10px;z-index:99999;width:min(360px,calc(100vw - 20px));max-height:calc(100vh - 20px);overflow:auto;background:#141a24;color:#e8edf5;font:13px/1.4 system-ui,sans-serif;border-radius:14px;padding:12px 14px;box-shadow:0 8px 30px #0008}'+
'#lmt h2{margin:0 0 2px;font-size:15px}#lmt small{color:#9fb0c6}#lmt .chips{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}'+
'#lmt button{font:inherit;border:1px solid #3a4a63;background:#1e2736;color:#e8edf5;border-radius:999px;padding:7px 12px;min-height:36px;cursor:pointer}'+
'#lmt button[aria-pressed=true]{background:#2f6fdb;border-color:#2f6fdb}#lmt button.go{background:#1f9d62;border-color:#1f9d62;font-weight:600}#lmt button:disabled{opacity:.5}'+
'#lmt select{font:inherit;background:#1e2736;color:#e8edf5;border:1px solid #3a4a63;border-radius:8px;padding:6px;min-height:36px;max-width:100%}'+
'#lmt .bar{height:8px;background:#26324a;border-radius:4px;overflow:hidden;margin:6px 0}#lmt .bar i{display:block;height:100%;width:0;background:#4fc3a1;transition:width .2s}'+
'#lmt table{border-collapse:collapse;width:100%;font-size:12px;margin-top:6px}#lmt td,#lmt th{padding:3px 4px;text-align:right;border-bottom:1px solid #26324a}#lmt th:first-child,#lmt td:first-child{text-align:left}'+
'#lmt .live{color:#9fb0c6;min-height:1.4em}#lmt.min .body{display:none}';
document.head.appendChild(css);
var box=document.createElement('div');box.id='lmt';
box.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center"><div><h2>Large map tester</h2><small>Tester version '+VERSION+'</small></div><button id="lmt-min" aria-label="Fold the tester card">Hide</button></div><div class="body">'+
'<p style="margin:6px 0 2px">Sizes to test (topics). The biggest sizes can be slow on a phone; leave them off if the page gets stuck.</p><div class="chips" id="lmt-sizes"></div>'+
'<label>Shape <select id="lmt-shape"></select></label>'+
'<div class="chips"><button class="go" id="lmt-go">Run the test</button><button id="lmt-stop" disabled>Stop</button></div>'+
'<div class="bar"><i id="lmt-bar"></i></div><div class="live" id="lmt-live">Ready. One run per device. Keep this tab in front until it finishes.</div>'+
'<div id="lmt-out"></div><div class="chips"><button id="lmt-dl" disabled>Download results</button><button id="lmt-map" title="Saves the generated map as a file you can open with File, Open">Download a test map file</button></div>'+
'<small>Measures the real app on this device: opening a map, then dragging and zooming it. Numbers compare this device with itself; they say nothing about other devices.</small></div>';
document.body.appendChild(box);
$('lmt-min').onclick=function(){box.classList.toggle('min');this.textContent=box.classList.contains('min')?'Show':'Hide'};
SIZES.forEach(function(n){var b=document.createElement('button');b.type='button';b.textContent=n.toLocaleString('en-US');b.setAttribute('aria-pressed',ON[n]?'true':'false');b.onclick=function(){ON[n]=!ON[n];b.setAttribute('aria-pressed',ON[n]?'true':'false')};$('lmt-sizes').appendChild(b)});
Object.keys(SHAPES).forEach(function(k){var o=document.createElement('option');o.value=k;o.textContent=SHAPES[k];if(k===shape)o.selected=true;$('lmt-shape').appendChild(o)});
$('lmt-shape').onchange=function(){shape=this.value};
function raf(){return new Promise(function(r){requestAnimationFrame(function(){requestAnimationFrame(r)})})}
function sleep(ms){return new Promise(function(r){setTimeout(r,ms)})}
function live(t){$('lmt-live').textContent=t}
function loadMap(txt){var st=$('app-status');st.textContent='Ready';var dt=new DataTransfer();dt.items.add(new File([txt],'m.json'));var f=$('file');f.files=dt.files;
 var run=true,mx=0,last=performance.now(),mc=new MessageChannel();mc.port1.onmessage=function(){var n=performance.now();if(n-last>mx)mx=n-last;last=n;if(run)mc.port2.postMessage(0)};
 var t0=performance.now();last=t0;mc.port2.postMessage(0);f.dispatchEvent(new Event('change'));
 return (async function(){while(!/Opened|not |error|Cannot/i.test(st.textContent)){await sleep(0);if(performance.now()-t0>90000)return{ok:false,open:90000,longest:mx,status:'timed out'}}
  await raf();run=false;var cancel=$('cancel');if(cancel&&cancel.offsetParent)cancel.click();return{ok:!/not |error|Cannot/i.test(st.textContent),open:performance.now()-t0,longest:mx,status:st.textContent.slice(0,60)}})()}
function frames(drive,count){return new Promise(function(res){var ts=[],i=0;function step(t){ts.push(t);if(i>=count){var d=[];for(var k=1;k<ts.length;k++)d.push(ts[k]-ts[k-1]);d.sort(function(a,b){return a-b});
 var tot=ts[ts.length-1]-ts[0];res({fps:(ts.length-1)/tot*1000,med:d[d.length>>1],worst:d[d.length-1]});return}drive(i++);requestAnimationFrame(step)}requestAnimationFrame(step)})}
function ev(type,x,y,extra){var o={bubbles:true,cancelable:true,clientX:x,clientY:y,pointerId:7,pointerType:'touch',isPrimary:true,button:0,buttons:type==='pointerup'?0:1};for(var k in extra||{})o[k]=extra[k];cv.dispatchEvent(new PointerEvent(type,o))}
async function panTest(){var r=cv.getBoundingClientRect(),x0=r.left+12,y0=r.top+12,W=Math.max(50,r.width-40),H=Math.max(50,r.height-40);ev('pointerdown',x0,y0);
 var out=await frames(function(i){var a=i/90*Math.PI*2;ev('pointermove',x0+W*0.5*(1-Math.cos(a)),y0+H*0.5*Math.sin(a)*0.5+H*0.25)},90);ev('pointerup',x0,y0);return out}
async function zoomTest(){var r=cv.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
 return await frames(function(i){var up=i<30||i>=60;cv.dispatchEvent(new WheelEvent('wheel',{bubbles:true,cancelable:true,clientX:cx,clientY:cy,deltaY:up?-40:40,deltaMode:0}))},90)}
async function addTest(){var sel=$('add');var t0=performance.now();sel.click();await raf();var ms=performance.now()-t0;var c=$('cancel');if(c&&c.offsetParent)c.click();await raf();return ms}
function fmt(x,d){return x==null?'-':x.toFixed(d)}
function render(){var h='<table><tr><th>Topics</th><th>Open s</th><th>Freeze ms</th><th>Pan FPS</th><th>Zoom FPS</th></tr>';
 results.forEach(function(r){h+='<tr><td>'+r.n.toLocaleString('en-US')+'</td><td>'+(r.ok?fmt(r.open/1000,2):'FAILED')+'</td><td>'+fmt(r.longest,0)+'</td><td>'+fmt(r.pan&&r.pan.fps,0)+'</td><td>'+fmt(r.zoom&&r.zoom.fps,0)+'</td></tr>'});
 $('lmt-out').innerHTML=results.length?h+'</table>':''}
async function run(){if(running)return;var list=SIZES.filter(function(n){return ON[n]});if(!list.length){live('Pick at least one size.');return}
 running=true;stopFlag=false;results=[];render();$('lmt-go').disabled=true;$('lmt-stop').disabled=false;$('lmt-dl').disabled=true;
 var steps=list.length*4,done=0,bar=$('lmt-bar');
 try{for(var li=0;li<list.length;li++){var n=list[li];if(stopFlag)break;
  live('Building a '+n.toLocaleString('en-US')+'-topic map (not timed)...');await sleep(30);var txt=gen(shape,n);
  live('Opening '+n.toLocaleString('en-US')+' topics...');await sleep(30);var rec={n:n,shape:shape};var o=await loadMap(txt);rec.ok=o.ok;rec.open=o.open;rec.longest=o.longest;rec.status=o.status;results.push(rec);render();bar.style.width=(++done/steps*100)+'%';
  if(!o.ok){done+=3;continue}
  $('fit').click();await raf();await sleep(200);
  live('Dragging the map at '+n.toLocaleString('en-US')+' topics...');rec.pan=await panTest();render();bar.style.width=(++done/steps*100)+'%';
  live('Zooming at '+n.toLocaleString('en-US')+' topics...');rec.zoom=await zoomTest();render();bar.style.width=(++done/steps*100)+'%';
  live('Adding a topic at '+n.toLocaleString('en-US')+' topics...');rec.add=await addTest();render();bar.style.width=(++done/steps*100)+'%';
  await sleep(300);}
 live(stopFlag?'Stopped. Results so far are below.':'Finished. Press Download results and send me the file.');
 }catch(e){live('Stopped by an error: '+(e&&e.message))}
 running=false;$('lmt-go').disabled=false;$('lmt-stop').disabled=true;$('lmt-dl').disabled=!results.length}
$('lmt-go').onclick=run;$('lmt-stop').onclick=function(){stopFlag=true};
function save(name,text,type){var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:type}));a.download=name;document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},500)}
$('lmt-dl').onclick=function(){var lines=['# Large map tester results','','Tester version: '+VERSION,'Shape: '+SHAPES[shape],'Browser: '+navigator.userAgent,'Screen: '+screen.width+'x'+screen.height+' window '+innerWidth+'x'+innerHeight+' pixel ratio '+devicePixelRatio,'Processors: '+(navigator.hardwareConcurrency||'?')+'  Memory hint GB: '+(navigator.deviceMemory||'?'),'','| Topics | Open s | Longest freeze ms | Pan FPS | Pan worst frame ms | Zoom FPS | Zoom worst frame ms | Add topic ms |','|---|---|---|---|---|---|---|---|'];
 results.forEach(function(r){lines.push('| '+r.n+' | '+(r.ok?fmt(r.open/1000,2):'FAILED: '+r.status)+' | '+fmt(r.longest,0)+' | '+fmt(r.pan&&r.pan.fps,1)+' | '+fmt(r.pan&&r.pan.worst,0)+' | '+fmt(r.zoom&&r.zoom.fps,1)+' | '+fmt(r.zoom&&r.zoom.worst,0)+' | '+fmt(r.add,0)+' |')});
 lines.push('','JSON: '+JSON.stringify({version:VERSION,shape:shape,ua:navigator.userAgent,results:results}));save('large-map-tester-'+VERSION+'.md',lines.join('\n'),'text/markdown')};
$('lmt-map').onclick=function(){var n=SIZES.filter(function(s){return ON[s]}).pop()||10000;save('test-map-'+shape+'-'+n+'.json',gen(shape,n),'application/json')};
window.__lmt={gen:gen,run:run,results:function(){return results}};
})();
