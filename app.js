'use strict';
const $=id=>document.getElementById(id);
const esc=value=>String(value??'').replace(/[<>"'&]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon=k=>'<svg class="i" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">'+paths[k]+'</svg>';
document.querySelectorAll('i[data-icon]').forEach(i=>i.innerHTML=icon(i.dataset.icon));
const labels={wolf:'Λύκος',boar:'Αγριογούρουνο',deer:'Ελάφι',fox:'Αλεπού'};
const keys=Object.keys(labels);
const mobile=matchMedia('(max-width:800px)');
const format=(s,year=true)=>new Date(s+'T12:00:00Z').toLocaleDateString('el-GR',{timeZone:'Europe/Athens',day:'numeric',month:'short',...(year?{year:'numeric'}:{})});
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Athens'}).format(new Date());
const when=r=>r.observed||r.published;
const norm=s=>s.toLocaleLowerCase('el').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('ς','σ').trim();
const name=k=>data.areas[k][0];
const center=k=>data.areas[k].slice(1);
const distinct=rows=>[...new Set(rows.map(r=>r.area))];
const count=(n,a='αναφορά',b='αναφορές')=>n+' '+(n===1?a:b);
const plural=(n,a,b)=>n===1?a:b;
const totals=r=>'<strong>'+r.length+'</strong> '+plural(r.length,'αναφορά','αναφορές')+' <span class="sep">·</span> <strong>'+distinct(r).length+'</strong> '+plural(distinct(r).length,'περιοχή','περιοχές');
const portrait=k=>'<span aria-hidden="true" class="portrait '+k+'"></span>';
const round=k=>'<span class="round '+k+'">'+portrait(k)+'</span>';
const ordered=rows=>[...rows].sort((a,b)=>when(b).localeCompare(when(a))||b.published.localeCompare(a.published));
let data,rows=[],map,markers,locations,street,streetActive=false,base='nature',timer,queryTimer;
let chosen=new Set();
const selected=k=>k==='all'?chosen.size===0:chosen.has(k);
const active=()=>chosen.size>0||$('period').value!=='all'||!!$('query').value;
const nowHistory=()=>location.hash==='#history';
const geo=k=>name(k)+' '+({ath:'Κέντρο Αθήνας Κουκάκι Παγκράτι Εθνικός Κήπος Σύνταγμα',ipp:'Μπελέτσι Αφίδνες',fyli:'Χασιά Φυλή',chai:'Δαφνί',thra:'Αχαρνές',var:'Αχαρνές',tat:'Πάρνηθα',kall:'Ραφήνα',vout:'Ραφήνα Μαραθώνας',ker:'Πειραιάς',dio:'Διόνυσος',par:'Πάρνηθα'}[k]||'');
function announce(text){
 $('toast').textContent=text;$('toast').hidden=false;clearTimeout(timer);
 timer=setTimeout(()=>$('toast').hidden=true,4100);
}
function getRows(){
 const q=norm($('query').value),period=$('period').value;
 let low='',high=today();
 if(period==='custom'){low=$('since').value;high=$('until').value||high}
 else if(period!=='all'){
  const d=new Date(high+'T00:00:00Z');
  d.setUTCDate(d.getUTCDate()-Number(period)+1);low=d.toISOString().slice(0,10);
 }
 const exact=Object.keys(data.areas).find(k=>norm(name(k))===q);
 const subset=data.records.filter(r=>(!q||(exact?r.area===exact:norm(geo(r.area)).includes(q)))&&when(r)>=low&&when(r)<=high);
 return [subset,ordered(subset.filter(r=>!chosen.size||chosen.has(r.species)))];
}
function choose(k){
 if(k==='all')chosen.clear();
 else if(chosen.has(k))chosen.delete(k);
 else chosen.add(k);
 if(chosen.size===4)chosen.clear();
 update(true);
}
function reset(){
 $('query').value='';chosen.clear();$('period').value='all';$('since').value='';$('until').value='';update(true)
}
function makeControls(){
 $('species').innerHTML=keys.map(k=>'<button class="animal '+k+'" data-k="'+k+'">'+portrait(k)+'<span>'+labels[k]+'</span><span class="count"></span></button>').join('');
 $('quick').innerHTML=['all',...keys].map(k=>'<button class="quick '+k+'" data-k="'+k+'">'+(k==='all'?'Όλα':portrait(k))+'</button>').join('');
 document.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>choose(b.dataset.k));
 $('areas').innerHTML=Object.values(data.areas).map(a=>a[0]).sort((a,b)=>a.localeCompare(b,'el')).map(n=>'<option value="'+esc(n)+'"></option>').join('');
 $('all').onclick=()=>choose('all');
 document.querySelectorAll('.reset').forEach(b=>b.onclick=reset);
 $('query').oninput=()=>{clearTimeout(queryTimer);queryTimer=setTimeout(()=>update(true),135)};
 $('query').onkeydown=e=>{if(e.key==='Enter'){update(true);drawer(false);$('query').blur()}};
 $('clear').onclick=()=>{$('query').value='';update(true);$('query').focus()};
 $('period').onchange=()=>update(true);
 ['since','until'].forEach(id=>{$(id).max=today();$(id).onchange=()=>update(true)});
 $('sort').onchange=drawHistory;
 $('info').onclick=$('legend').onclick=()=>$('about').showModal();
 $('showFilters').onclick=()=>drawer(true);
 $('hideFilters').onclick=$('done').onclick=$('shade').onclick=()=>drawer(false);
 $('mobileSearch').onclick=()=>{drawer(true);$('query').focus()};
 $('mobileSummary').onclick=()=>{location.hash='history'};
 document.querySelectorAll('dialog').forEach(d=>{
  d.querySelector('.close').onclick=()=>d.close();
  d.addEventListener('click',e=>{if(e.target===d&&!(e.clientX>=d.getBoundingClientRect().left&&e.clientX<=d.getBoundingClientRect().right&&e.clientY>=d.getBoundingClientRect().top&&e.clientY<=d.getBoundingClientRect().bottom))d.close()});
 });
 document.addEventListener('keydown',e=>{if(e.key==='Escape'){drawer(false);layers(false)}});
 $('home').onclick=()=>{reset();drawer(false)};
 window.addEventListener('hashchange',route);
}
function drawer(show){
 $('panel').classList.toggle('open',show);$('shade').hidden=!show;
 $('showFilters').setAttribute('aria-expanded',String(show));
 if(show){$('panel').scrollTop=0;$('hideFilters').focus()}
}
function route(){
 drawer(false);layers(false);
 const hist=nowHistory();
 document.body.classList.toggle('is-history',hist);
 $('historyView').hidden=!hist;$('mapView').hidden=hist;
 $(hist?'mapLink':'historyLink').removeAttribute('aria-current');
 $(hist?'historyLink':'mapLink').setAttribute('aria-current','page');
 document.title=(hist?'Ιστορικό':'Χάρτης άγριας ζωής')+' · Ίχνη Αττικής';
 if(hist){drawHistory();$('historyView').scrollTop=0}
 else{map.invalidateSize({pan:false});fitResults()}
}
function update(refit){
 let subset;[subset,rows]=getRows();
 $('custom').hidden=$('period').value!=='custom';
 $('until').min=$('since').value;
 $('since').max=$('until').value||today();
 $('clear').hidden=!$('query').value;
 $('reset').hidden=!active();
 $('all').setAttribute('aria-pressed',String(!chosen.size));
 document.querySelectorAll('[data-k]').forEach(b=>{
  const k=b.dataset.k,n=k==='all'?subset.length:subset.filter(r=>r.species===k).length;
  b.setAttribute('aria-pressed',String(selected(k)));
  const title=(labels[k]||'Όλα τα είδη')+', '+count(n);
  b.setAttribute('aria-label',title);b.title=title;
  if(b.querySelector('.count'))b.querySelector('.count').textContent=n;
 });
 $('summary').innerHTML=$('archiveCount').innerHTML=totals(rows);
 $('mobileSummary').innerHTML=totals(rows)+'<small>'+(active()?'Φιλτραρισμένο ιστορικό':'Τελευταίος έλεγχος '+format(data.checked))+'</small>';
 $('done').textContent='Προβολή αποτελεσμάτων ('+rows.length+')';
 $('showFilters').style.color=active()?'#197248':'';
 $('empty').hidden=!!rows.length;
 $('recentRows').innerHTML=rows.slice(0,3).map((r,i)=>'<button class="recent-item" data-index="'+i+'">'+round(r.species)+'<div><strong class="recentName">'+esc(name(r.area))+'</strong><small>'+labels[r.species]+'</small></div><time datetime="'+when(r)+'" title="'+(r.observed?'Εμφάνιση':'Δημοσίευση')+'">'+format(when(r),when(r).slice(0,4)!==today().slice(0,4))+'</time>'+icon('ChevronRight')+'</button>').join('')||'<p class="empty-list">Δεν βρέθηκαν αναφορές με αυτά τα φίλτρα.</p>';
 $('recentRows').querySelectorAll('button').forEach(b=>b.onclick=()=>showDetail([rows[+b.dataset.index]],true));
 if(nowHistory()){drawHistory();$('historyView').scrollTop=0}
 else if(refit){fitResults()}else{drawMap()}
}
function sourceLink(r){
 try{const u=new URL(r.url);if(u.protocol!=='https:')return '';return '<a rel="noopener noreferrer" target="_blank" href="'+esc(u.href)+'">'+esc(r.publisher)+' '+icon('ExternalLink')+'</a>'}catch{return ''}
}
function story(r,showPin=true){
 const date=(r.observed?'Εμφάνιση ':'Δημοσίευση ')+'<time datetime="'+when(r)+'">'+format(when(r))+'</time>';
 return '<article class="story"><div class="art-meta">'+round(r.species)+'<div><h3>'+labels[r.species]+' · '+esc(name(r.area))+'</h3><div class="meta">'+icon('CalendarDays')+date+'</div></div></div><p>'+esc(r.summary)+'</p><div class="source">'+sourceLink(r)+(showPin?'<button data-spot="'+esc(r.area)+'">'+icon('MapPin')+' Στον χάρτη</button>':'')+'</div></article>';
}
function linkSpots(container){
 container.querySelectorAll('[data-spot]').forEach(b=>b.onclick=()=>{
  $('details').close();$('query').value=name(b.dataset.spot);
  if(nowHistory()){history.pushState(null,'','#map');route()}
  update(true);
 });
}
function drawHistory(){
 const list=[...rows];
 if($('sort').value==='old')list.reverse();
 if($('sort').value==='zone')list.sort((a,b)=>name(a.area).localeCompare(name(b.area),'el'));
 $('historyRows').innerHTML=list.map(r=>story(r)).join('')||'<div class="story"><p>Δεν βρέθηκαν αναφορές με αυτά τα φίλτρα.</p><button class="text">Καθαρισμός φίλτρων</button></div>';
 if(!list.length)$('historyRows').querySelector('button').onclick=reset;
 linkSpots($('historyRows'));
}
function breakdown(list){
 return keys.map(k=>[k,list.filter(r=>r.species===k).length]).filter(x=>x[1]).sort((a,b)=>b[1]-a[1]);
}
function showDetail(list,fromList=false){
 let areas=distinct(list);
 $('detailsTitle').textContent=areas.length===1?name(areas[0]):count(list.length)+' σε '+areas.length+' περιοχές';
 let head=areas.map(a=>'<div class="breakdown">'+(areas.length===1?'':'<h3>'+esc(name(a))+'</h3>')+breakdown(list.filter(r=>r.area===a)).map(([k,n])=>'<span class="chip '+k+'">'+portrait(k)+labels[k]+' · '+n+'</span>').join('')+'</div>').join('');
 if(areas.length>1)head+='<button class="zoom-group">'+icon('Scan')+' Μεγέθυνση περιοχών</button>';
 $('detailsBody').innerHTML=head+ordered(list).map(r=>story(r,fromList||areas.length>1)).join('');
 linkSpots($('detailsBody'));
 if(areas.length>1)$('detailsBody').querySelector('.zoom-group').onclick=()=>{$('details').close();fitResults(areas,true)};
 $('details').showModal();$('details').scrollTop=0;
}
const places=[
 [37.981,23.728,'Αθήνα','city'],[38.162,23.701,'ΠΑΡΝΗΘΑ','hill'],[38.07,23.88,'ΠΕΝΤΕΛΗ','hill'],
 [37.935,23.80,'ΥΜΗΤΤΟΣ','hill'],[37.772,23.619,'ΣΑΡΩΝΙΚΟΣ ΚΟΛΠΟΣ','sea'],[38.10,24.145,'Ν. ΕΥΒΟΪΚΟΣ','sea'],
 [37.945,23.646,'Πειραιάς','town'],[38.044,23.542,'Ελευσίνα','town'],[38.15,23.959,'Μαραθώνας','town'],
 [38.069,23.812,'Κηφισιά','town'],[37.898,23.87,'Κορωπί','town'],[38.002,23.34,'Μέγαρα','town'],
 [37.955,23.49,'Σαλαμίνα','town'],[37.866,23.756,'Γλυφάδα','town'],[38.022,24.005,'Ραφήνα','town'],
 [38.102,23.669,'Φυλή','town'],[37.713,24.055,'Λαύριο','town'],[38.295,23.753,'Ωρωπός','town'],
 [38.08,23.74,'Αχαρνές','town'],[38.021,23.795,'Χαλάνδρι',''],[38.133,23.755,'Θρακομακεδόνες',''],
 [37.961,23.914,'Σπάτα',''],[37.975,24.0,'Αρτέμιδα',''],[37.875,23.929,'Μαρκόπουλο',''],
 [37.827,23.977,'Κερατέα',''],[38.083,23.985,'Νέα Μάκρη',''],[38.253,23.78,'Μαλακάσα',''],
 [38.073,23.502,'Μάνδρα',''],[38.012,23.685,'Περιστέρι',''],[38.031,23.571,'Ασπρόπυργος',''],
 [37.806,23.811,'Βάρκιζα',''],[37.735,23.943,'Ανάβυσσος',''],[37.675,24.023,'Σούνιο',''],
 [37.746,23.434,'Αίγινα','town'],[38.15,23.342,'Βίλια',''],[38.194,23.303,'Ερυθρές',''],[38.16,23.412,'ΚΙΘΑΙΡΩΝΑΣ','hill'],
 [38.256,23.644,'Αυλώνας',''],[38.315,23.587,'Οινόφυτα',''],[38.383,23.21,'Θήβα','town'],[38.463,23.598,'Χαλκίδα','town'],
 [38.195,24.235,'Νέα Στύρα',''],[38.019,24.416,'Κάρυστος','town'],[38.304,24.147,'Ε Υ Β Ο Ι Α','hill'],
 [37.988,23.154,'Κινέτα',''],[38.071,23.196,'Αλεποχώρι',''],[38.149,23.853,'Άγιος Στέφανος',''],
 [38.045,23.804,'Μαρούσι',''],[38.023,23.749,'Νέα Ιωνία',''],[37.997,23.854,'Αγία Παρασκευή',''],
 [37.974,23.784,'Ζωγράφου',''],[37.942,23.703,'Καλλιθέα',''],[37.93,23.755,'Ηλιούπολη',''],
 [37.821,23.805,'Βάρη',''],[38.194,23.871,'Αφίδνες',''],[38.19,23.945,'Λίμνη Μαραθώνα','small'],
 [37.77,23.89,'Λαγονήσι',''],[37.884,24.006,'Πόρτο Ράφτη',''],[37.639,24.324,'Κέα','town'],
 [37.524,23.458,'Πόρος','town'],[37.71,23.339,'Αγκίστρι',''],[37.353,23.464,'Ύδρα','town']
];
function layers(show){$('layerMenu').hidden=!show;$('layer').setAttribute('aria-expanded',String(show))}
function setBase(next){
 base=next;layers(false);let on=base==='osm';
 document.querySelectorAll('[data-layer]').forEach(b=>{
  const active=b.dataset.layer===base;b.setAttribute('aria-pressed',String(active));b.innerHTML=(active?icon('Check'):'')+(b.dataset.layer==='osm'?'OpenStreetMap':'Φυσικός χάρτης')
 });
 if(on&&!map.hasLayer(street)){streetActive=false;street.addTo(map)}
 if(!on&&map.hasLayer(street)){map.removeLayer(street);streetActive=false}
 drawMap();
}
function createMap(){
 map=L.map('map',{zoomControl:false,zoomSnap:.1,zoomDelta:.75,wheelPxPerZoomLevel:115,maxZoom:14,minZoom:8.8,zoomAnimation:false,fadeAnimation:false,markerZoomAnimation:false,maxBoundsViscosity:1,maxBounds:[[35.58,22.64],[38.63,24.78]]});
 map.attributionControl.setPrefix('<a href="https://leafletjs.com/" target="_blank" rel="noopener">Leaflet</a>');
 map.createPane('base');map.getPane('base').style.zIndex=155;
 map.createPane('names');map.getPane('names').style.zIndex=410;
 L.imageOverlay('./assets/attica.webp',[[37.23,22.62],[38.66,24.86]],{pane:'base',attribution:'<a href="https://github.com/peterdsp/greece-prefectures-and-units" target="_blank" rel="noopener">© P. Dhespollari</a>'}).addTo(map);
 street=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:17,attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>'});
 street.on('tileload',()=>{if(!streetActive&&base==='osm'){streetActive=true;drawMap()}});
 street.on('tileerror',()=>{if(base==='osm'){setBase('nature');announce('Δεν φορτώθηκε το OpenStreetMap. Εμφανίζεται ο φυσικός χάρτης.')}});
 markers=L.layerGroup().addTo(map);locations=L.layerGroup().addTo(map);
 L.control.scale({imperial:false,maxWidth:92}).addTo(map);
 map.on('click',()=>layers(false));map.on('zoomend',drawMap);
 $('plus').onclick=()=>map.zoomIn(.8);$('minus').onclick=()=>map.zoomOut(.8);
 $('fit').onclick=()=>fitResults();
 $('layer').onclick=()=>layers($('layerMenu').hidden);
 document.querySelectorAll('[data-layer]').forEach(b=>b.onclick=()=>setBase(b.dataset.layer));
 window.addEventListener('resize',()=>{clearTimeout(window.resizeWait);window.resizeWait=setTimeout(()=>{
 if(!mobile.matches)drawer(false);
 if(!nowHistory()){map.invalidateSize({pan:false});fitResults()}
 },175)});
 map.setView([37.99,23.73],10);setBase('nature');
}
function fitResults(areaIds=distinct(rows),zoom=false){
 if(!areaIds.length)areaIds=Object.keys(data.areas);
 const narrow=mobile.matches,r=$('panel').getBoundingClientRect();
 const left=narrow?36:Math.ceil(r.right)+56;
 const top=narrow?128:74,right=narrow?55:82,bottom=narrow?132:94;
 let bounds=L.latLngBounds(areaIds.map(center));
 const maxZ=areaIds.length===1?12:zoom?13.5:11.55;
 const padTL=L.point(left,top),padBR=L.point(right,bottom);
 const size=map.getSize();
 const z=Math.max(8.8,Math.min(maxZ,map.getBoundsZoom(bounds,false,padTL.add(padBR))));
 const pos=map.project(bounds.getCenter(),z).add(padBR.subtract(padTL).divideBy(2));
 if(areaIds.some(k=>center(k)[0]<37.25)&&base==='nature')setBase('osm');
 map.setView(map.unproject(pos,z),z,{animate:false});
 drawMap();
}
function drawMap(){
 if(!map||!markers||!map.getZoom()||!data||nowHistory())return;
 markers.clearLayers();locations.clearLayers();
 const small=mobile.matches,z=map.getZoom();
 $('plus').disabled=z>=14;$('minus').disabled=z<=8.8;
 const toP=p=>map.project(p,z);
 const groups=distinct(rows).map(a=>({a:[a],p:toP(center(a))}));
 const minimum=small?47:62;
 // Merge the closest pair until the circular markers no longer overlap.
 for(;;){
  let pick=null,dist=minimum;
  for(let i=0;i<groups.length;i++)for(let j=i+1;j<groups.length;j++){
    const d=groups[i].p.distanceTo(groups[j].p);
    if(d<dist){dist=d;pick=[i,j]}
  }
  if(!pick)break;
  const [i,j]=pick,u=groups[i],v=groups[j];
  u.p=u.p.multiplyBy(u.a.length).add(v.p.multiplyBy(v.a.length)).divideBy(u.a.length+v.a.length);
  u.a.push(...v.a);groups.splice(j,1);
 }
 const boxes=[];
 for(const group of groups){
  const list=rows.filter(r=>group.a.includes(r.area));
  const types=breakdown(list),k=types[0][0],mixed=types.length>1;
  const dia=(small?36:46)+Math.min(small?6:9,Math.ceil(Math.log2(list.length)*3));
  const html='<div class="pin '+k+(mixed?' mixed':'')+'">'+portrait(k)+(mixed?'<span class="portrait satellite '+types[1][0]+'"></span>':'')+'<b>'+list.length+'</b></div>';
  const loc=group.a.map(name).join(' · '),detail=types.map(([k,n])=>labels[k]+' × '+n).join(' · ');
  const point=map.unproject(group.p,z);
  const marker=L.marker(point,{icon:L.divIcon({className:'bubble',html,iconSize:[dia,dia],iconAnchor:[dia/2,dia/2]}),keyboard:true,riseOnHover:true}).addTo(markers);
  marker.on('click',()=>{marker.closeTooltip();showDetail(list)});
  if(!small&&!L.Browser.touch)marker.bindTooltip('<b>'+esc(loc)+'</b><br><small>'+detail+'</small>',{direction:'top',className:'bio-tip',offset:[0,-dia/2-5],opacity:1});
  const el=marker.getElement();el.setAttribute('aria-label',loc+', '+count(list.length)+'. '+detail);
  el.setAttribute('role','button');el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();showDetail(list)}};
  let r=dia/2+5;boxes.push([group.p.x-r,group.p.y-r-4,group.p.x+r+3,group.p.y+r]);
 }
 if(streetActive)return;
 const candidates=[...places,...distinct(rows).map(k=>[...center(k),name(k),'small'])];
 const used=new Set();
 for(const [lat,lon,t,kind] of candidates){
  if(used.has(t))continue;
  const p=toP([lat,lon]);const w=t.length*(kind==='sea'?10:kind==='city'?13:kind==='town'?9:8)+9;
  const h=kind==='city'?30:22;
  const offsets=kind==='sea'?[[0,0]]:[[0,0],[0,small?34:42],[0,small?-35:-43],[w/2+34,0],[-w/2-34,0]];
  for(let [x,y] of offsets){
   const b=[p.x+x-w/2,p.y+y-h/2,p.x+x+w/2,p.y+y+h/2];
   if(boxes.some(a=>b[0]<a[2]&&b[2]>a[0]&&b[1]<a[3]&&b[3]>a[1]))continue;
   if((x||y)&&kind===''&&z<10.35)continue;
   const point=map.unproject(p.add([x,y]),z);
   const html='<span class="'+kind+'">'+esc(t)+'</span>';
   L.marker(point,{pane:'names',icon:L.divIcon({className:'map-label',html,iconSize:[0,0]}),keyboard:false,interactive:false}).addTo(locations);
   used.add(t);boxes.push(b);break;
  }
 }
}
async function readData(url){
 let resp=await fetch(url,{cache:'no-cache',signal:AbortSignal.timeout?.(8500)});
 if(!resp.ok)throw Error('HTTP '+resp.status);
 let d=await resp.json();
 if(!Array.isArray(d.records)||!d.areas||!d.checked||d.records.some(r=>!keys.includes(r.species)||!Array.isArray(d.areas[r.area])||!r.published))throw Error('Μη έγκυρο αρχείο');
 return d;
}
function statusDate(){
 $('sync').innerHTML=icon('RefreshCw')+'Τελευταίος έλεγχος '+esc(format(data.checked));
 $('checked').textContent='Τελευταίος έλεγχος πηγών στις '+format(data.checked)+'.';
}
async function start(){
 try{
  data=await readData('./sightings.json');
  makeControls();
  const params=new URLSearchParams(location.search);
  const area=params.get('area');
  if(Object.hasOwn(data.areas,area)) $('query').value=name(area);
  for(const species of params.getAll('species')) if(keys.includes(species)) chosen.add(species);
  statusDate();createMap();update(false);route();
 }catch(err){
  console.error(err);$('empty').textContent='Δεν φορτώθηκε το ιστορικό. Ανανέωσε τη σελίδα.';$('empty').hidden=false;
 }
}
start();
