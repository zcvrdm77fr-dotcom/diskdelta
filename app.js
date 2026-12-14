'use strict';
const $ = (s, root=document) => root.querySelector(s);
const $$ = (s, root=document) => Array.from(root.querySelectorAll(s));
const main = $('#main'), modal = $('#modal'), query = $('#query');
const attr = s => String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const flat = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const icons = {
  search:'<circle cx="10.6" cy="10.6" r="7.5"/><path d="m16.2 16.2 5 5"/>',
  bookmark:'<path d="M6.5 3h11A1.5 1.5 0 0 1 19 4.5V21l-7-4.6L5 21V4.5A1.5 1.5 0 0 1 6.5 3Z"/>',
  down:'<path d="m6 9 6 6 6-6"/>', left:'<path d="m15 6-6 6 6 6"/>', right:'<path d="m9 6 6 6-6 6"/>',
  play:'<path fill="currentColor" d="M5 4c0-1.6 1.6-2.4 3-1.6L21 10.5c1.2.7 1.2 2.3 0 3L8 21.6c-1.4.8-3 0-3-1.6Z" stroke="none"/>',
  plus:'<path d="M12 4v16M4 12h16"/>', x:'<path d="m5 5 14 14m0-14L5 19"/>',
  star:'<path stroke="none" fill="currentColor" d="M11 2.1a1.1 1.1 0 0 1 2 0l2.8 5.7 6.3.92c.93.14 1.3 1.28.63 1.94l-4.54 4.42 1.07 6.26c.16.94-.82 1.64-1.65 1.2l-5.61-2.96-5.61 2.96c-.83.44-1.8-.26-1.65-1.2l1.07-6.26-4.54-4.42c-.68-.66-.31-1.8.63-1.94l6.3-.92Z"/>',
  check:'<path d="m4 12 5 5L20 6"/>',
  trend:'<path d="m2 17 7-7 4.5 4.5L22 6m-7 0h7v7"/>',
  fire:'<path d="M12 2c1 5-6 6-4 12-2-1-2.8-2.7-3-4.3C-.8 19 9 24.9 15.9 21.1 22.8 17.4 21.1 10.7 17.5 7c.5 2.1-.6 3.2-1.4 3.6C17 6.5 14.7 3.3 12 2Z" />',
  dice:'<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 8h.1M16 8h.1M12 12h.1M8 16h.1M16 16h.1" stroke-width="2.8"/>',
  film:'<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M7 4v16M17 4v16M2 9h5m-5 6h5m10-6h5m-5 6h5"/>'
};
function icon(k) {
  return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">'+icons[k]+'</svg>';
}
$$('[data-icon]').forEach(i=>i.outerHTML=icon(i.dataset.icon));
const genres=['Toiminta','Seikkailu','Scifi','Trilleri','Komedia','Kauhu','Draama','Rikos','Romantiikka','Animaatio','Fantasia','Dokumentti','Sota','Perhe','Mysteeri','Historia'];
$('#genrelist').innerHTML=genres.map(g=>'<a href="#genre/'+g+'">'+g+'</a>').join('');
const slides=['tt15239678','tt16311594','tt1877830','tt12042730','tt15398776'];
const blurbs={
  tt15239678:'Paul Atreides liittyy Chanin ja fremenien riveihin kostaakseen perheensä tuhon. Arrakisin aavikolla hänen on valittava rakkauden ja koko maailmankaikkeuden tulevaisuuden välillä.',
  tt16311594:'Sonny Hayes palaa Formula 1 -radoille pelastamaan vanhan ystävänsä tallin. Hänen kovin vastustajansa saattaa istua viereisessä autossa.',
  tt1877830:'Arvuuttaja jättää rikospaikoille viestejä suoraan Batmanille. Jäljet johtavat Gothamin valtaeliittiin ja lopulta Bruce Waynen omaan perheeseen.',
  tt12042730:'Ryland Grace herää avaruusaluksessa vailla muistikuvia tehtävästään. Kaukana Maasta hänelle selviää, miksi Aurinko himmenee ja kuka voisi auttaa.',
  tt15398776:'Fyysikko J. Robert Oppenheimer kokoaa tutkijaryhmän keskelle New Mexicon autiomaata. Salainen hanke muuttaa sekä maailman että hänen oman elämänsä.',
  tt0816692:'Maapallon sadot tuhoutuvat yksi kerrallaan. Entinen koelentäjä Cooper jättää lapsensa etsiäkseen ihmiskunnalle uutta kotia toiselta puolelta avaruutta.',
  tt9362722:'Miles Morales tempautuu halki rinnakkaisten maailmojen. Kun muut hämähäkkisankarit kertovat, mitä hänen täytyy menettää, Miles päättää kirjoittaa tarinansa itse.',
  tt10366206:'John Wick löytää keinon päästä eroon häntä jahtaavasta neuvostosta. Tie vapauteen vie Osakasta Pariisiin ja asettaa vastakkain vanhat ystävät.',
  tt6263850:'Wade Wilsonin hiljainen arki loppuu, kun hänen maailmansa joutuu vaaraan. Apuun tarvitaan Wolverinea, joka haluaisi vain olla rauhassa.',
  tt1856101:'Los Angelesissa vuonna 2049 poliisi K löytää salaisuuden, joka ajaa hänet etsimään vuosikymmeniä sitten kadonnutta Rick Deckardia.',
  tt1375666:'Ammattivaras Cobb tunkeutuu ihmisten uniin. Tällä kertaa hänen pitäisi istuttaa ajatus toisen ihmisen mieleen ja saada tämä uskomaan sitä omakseen.',
  tt0133093:'Ohjelmoija Neo saa viestin, joka pakottaa hänet kyseenalaistamaan kaiken, mitä hän tietää ympäröivästä todellisuudesta.',
  tt0472566:'Kapteeni Pirk on juuttunut miehistöineen 2000-luvun alkuun. Tie takaisin tähtiin alkaa pienestä suomalaisesta asunnosta.',
  tt0079944:'Opas vie kirjailijan ja professorin suljetulle Vyöhykkeelle. Sen keskellä on huone, jonka sanotaan toteuttavan ihmisen syvimmän toiveen.',
  tt0069293:'Psykologi saapuu vierasta planeettaa kiertävälle tutkimusasemalle. Siellä vastassa on ihminen, jonka hän luuli menettäneensä lopullisesti.',
  fi113528:'Edvin Laineen tulkinta Väinö Linnan romaanista seuraa konekiväärikomppanian sotilaita jatkosodan alusta aselepoon.',
  fi107893:'Varakas Bruno Rygseck löytyy kylpyammeestaan kuolleena. Komisario Palmu alkaa epäillä, että talon vieraista jokainen tietää enemmän kuin kertoo.',
  fi107867:'Lapin tuntureilla nuori Pirita turvautuu šamaanin apuun saadakseen miehensä rakkauden takaisin. Toiveella on hirvittävä hinta.'
};
elonet[0].alias='The Unknown Soldier';
const free = m => Boolean(m.video || m.vod || m.film);
const listById=new Map([...catalog,...shorts,...elonet].map(m=>[m.id,m]));
const byId=id=>listById.get(id);
const pick=xs=>xs.split(' ').map(byId).filter(Boolean);
const popular=pick('tt1877830 tt0816692 tt6263850 tt16311594 tt9362722 tt15398776 tt10366206 tt12042730 tt1856101 tt1745960 tt1375666 tt1630029 tt15239678 tt12037194 tt7286456 tt5950044 tt1160419 tt9603208');
const freePicks=pick('tt0472566 fi113528 tt3472226 fi107893 tt0079944 fi107867 tt0069293 fi123566 tt0091251 fi105505 fi117319 fi117272');
const uniq=arr=>[...new Map(arr.map(m=>[m.id,m])).values()];
const local=uniq([...popular,...catalog,...shorts,...elonet]);
const groups={
  suositut:['Suositut nyt',popular],
  ilmaiset:['Ilmaiseksi katsottavissa',uniq([...freePicks,...shorts,...elonet])],
  parhaat:['Parhaiten arvioidut',catalog.filter(m=>Number(m.rating)>=8).sort((a,b)=>b.rating-a.rating)],
  lyhyet:['Lyhytelokuvat',shorts],
  kotimaiset:['Kotimaiset klassikot',elonet],
  jannitys:['Jännitystä iltaan',catalog.filter(m=>m.genres.some(g=>['Trilleri','Kauhu','Mysteeri'].includes(g)))],
  animaatio:['Animaatiot',catalog.filter(m=>m.genres.includes('Animaatio'))]
};
function read(key,fallback){
  try{return JSON.parse(localStorage.getItem('kino.v1.'+key))??fallback}catch{return fallback}
}
function persist(key,value){
  try{localStorage.setItem('kino.v1.'+key,JSON.stringify(value));return true}catch{return false}
}
const saved=new Map();
for(const m of [].concat(read('list',[]))){
  if(m && /^(tt|fi|bl)\d+$/.test(m.id) && typeof m.title==='string'){
    const item=byId(m.id) || {id:m.id,title:m.title,year:Number(m.year)||0,genres:[],remote:true};
    saved.set(m.id,item);listById.set(m.id,item);
  }
}
let progress=read('position',{}),slide=0,toastTimer,view,filtered,page=0,searchTimer,request,options;
function toast(message){
  $('#notice').textContent=message;
  $('#notice').classList.add('on');
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>$('#notice').classList.remove('on'),2200);
}
function label(m){return m.fi||m.title}
const runtime=min=>min?[min>=60?Math.floor(min/60)+' t':'',min%60?min%60+' min':''].filter(Boolean).join(' '):'';
const rating=m=>Number(m.rating)>0?'<span class="rating" title="IMDb">'+icon('star')+Number(m.rating).toFixed(1).replace('.',',')+'</span>':'';
const metahub=(m,type)=>'https://images.metahub.space/'+type+'/'+(type==='poster'?'small':'medium')+'/'+m.id+'/img';
const poster=m=>m.vod?'https://api.finna.fi/Cover/Show?source=Solr&id=kavi.elonet_elokuva_'+m.id.slice(2)+'&index=0&size=medium':m.still||metahub(m,'poster');
const scene=m=>m.id===slides[0]?'https://image.tmdb.org/t/p/w1280/87IVlclAfWL6mdicU1DDuxdwXwe.jpg':m.still||metahub(m,'background');
function meta(m){
  const age=m.age?'<span class="age">'+(m.age==='S'?'S':'K-'+attr(m.age))+'</span>':'';
  return '<div class="meta">'+[rating(m),m.year,runtime(m.min),attr(m.genres.slice(0,2).join(', '))].filter(Boolean).join('<span class="sep"></span>')+age+'</div>';
}
function listButton(m,quick=false){
  const on=saved.has(m.id);
  return `<button class="${quick?'quick':'btn save'}${on?' saved':''}" aria-pressed="${on}" aria-label="${on?'Poista listalta':'Lisää listalle'} – ${attr(label(m))}" data-save="${m.id}">${icon(on?'check':quick?'bookmark':'plus')}${quick?'':on?'Omalla listalla':'Lisää listalle'}</button>`;
}
function toggle(m){
  const on=saved.has(m.id);
  if(on)saved.delete(m.id);else saved.set(m.id,m);
  const ok=persist('list',Array.from(saved.values(),({id,title,year})=>({id,title,year})));
  $$('[data-save="'+m.id+'"]').forEach(b=>b.outerHTML=listButton(m,b.classList.contains('quick')));
  if(view==='lista')render();
  toast(ok?(on?'Poistettu omalta listalta':'Lisätty omalle listalle'):'Muutos on voimassa vain tällä välilehdellä');
}
function card(m,index){
  const badge=free(m)?'<span class="tag">'+icon('play')+'Ilmainen</span>':rating(m);
  const pct=m.video&&progress[m.id]?.fraction;
  return `<article class="card ${m.video?'short':''}">
    <button class="card-open" data-open="${m.id}" aria-label="${attr(label(m))} ${m.year||''}">
      <span class="cover"><span class="fallback">${attr(label(m))}</span>
        <img ${index>=6?'loading="lazy"':''} decoding="async" src="${attr(poster(m))}" alt="">
        ${badge}<span class="open-icon">${icon('play')}</span>
        ${pct?'<progress value="'+Number(pct)+'"></progress>':''}
      </span>
      <span class="card-title" title="${attr(label(m))}">${attr(label(m))}</span>
      <span class="sub">${[m.year,m.video?runtime(m.min):attr(m.genres[0])].filter(Boolean).join(' · ')}</span>
    </button>${listButton(m,true)}</article>`;
}
document.addEventListener('error',e=>{
  const img=e.target;
  if(img.tagName!=='IMG')return;
  if(img.classList.contains('movie-logo'))img.replaceWith(document.createTextNode(img.alt));
  else if(img.classList.contains('backdrop')&&!img.dataset.retry){
    img.dataset.retry='1';img.src=metahub(byId(slides[slide]),'background');
  } else img.remove();
},true);
function hero(){
  const m=byId(slides[slide]), cls=slide===0?'dune':'';
  return `<div class="art ${cls}"><img fetchpriority="high" class="backdrop" alt="" src="${scene(m)}"></div>
  <div class="hero-copy"><h1 class="${cls}"><img class="movie-logo" alt="${attr(m.title)}" src="${metahub(m,'logo')}"></h1>
    ${meta(m)}<p class="synopsis">${attr(blurbs[m.id])}</p>
    <div class="actions"><button class="btn primary" data-open="${m.id}">${icon('play')}Katso nyt</button>${listButton(m)}</div>
  </div>
  <div class="slider"><div class="dots">${slides.map((id,i)=>`<button data-slide="${i}" class="${slide===i?'active':''}" aria-label="${attr(label(byId(id)))}" aria-pressed="${slide===i}"></button>`).join('')}</div>
    <button class="circle" data-slide="prev" aria-label="Edellinen elokuva">${icon('left')}</button>
    <button class="circle" data-slide="next" aria-label="Seuraava elokuva">${icon('right')}</button>
  </div>`;
}
function setSlide(i){
  const focused=document.activeElement?.dataset.slide;
  slide=(i+slides.length)%slides.length;
  $('.hero').innerHTML=hero();
  if(focused) $('[data-slide="'+focused+'"]').focus({preventScroll:true});
}
function shelf(key,movies=groups[key][1]){
  return `<section class="shelf"><div class="shelf-head">
    <h2>${key==='suositut'?icon('fire'):''}${groups[key][0]}</h2>
    <a href="#${key}">Näytä kaikki ${icon('right')}</a></div>
    <div class="rail">${movies.slice(0,18).map(card).join('')}</div>
    <button class="circle rail-side prev" data-scroll="-1" aria-label="Edelliset elokuvat" hidden>${icon('left')}</button>
    <button class="circle rail-side next" data-scroll="1" aria-label="Seuraavat elokuvat">${icon('right')}</button>
  </section>`;
}
function edges(r){
  const parent=r.parentElement;
  $('.prev',parent).hidden=r.scrollLeft<2;
  $('.next',parent).hidden=r.scrollLeft+r.clientWidth>r.scrollWidth-3;
}
function home(){
  const unfinished=shorts.filter(m=>progress[m.id]?.time>0).sort((a,b)=>progress[b.id].when-progress[a.id].when);
  groups.jatka=['Jatka katselua',unfinished];
  main.innerHTML='<section class="wrap hero" aria-label="Poiminnat">'+hero()+'</section><div class="shelves wrap">'+
    (unfinished.length?shelf('jatka'):'')+shelf('suositut')+shelf('ilmaiset',freePicks)+shelf('parhaat')+shelf('lyhyet')+shelf('jannitys')+shelf('kotimaiset')+shelf('animaatio')+'</div>';
  for(const r of $$('.rail')){edges(r);r.addEventListener('scroll',()=>edges(r),{passive:true})}
  let x,y;
  $('.hero').addEventListener('touchstart',e=>{x=e.touches[0].clientX;y=e.touches[0].clientY},{passive:true});
  $('.hero').addEventListener('touchend',e=>{
    const dx=e.changedTouches[0].clientX-x,dy=e.changedTouches[0].clientY-y;
    if(Math.abs(dx)>60&&Math.abs(dx)>Math.abs(dy)*1.5)setSlide(slide+(dx<0?1:-1));
  },{passive:true});
}
window.addEventListener('resize',()=>$$('.rail').forEach(edges));

const cbase='https://v3-cinemeta.strem.io/';
const jwSearch=q=>'https://www.justwatch.com/fi/etsi?q='+encodeURIComponent(q);
const external=(url,content,cls='')=>`<a href="${attr(url)}" target="_blank" rel="noopener noreferrer" class="${cls}">${content}</a>`;
const statusText=(node,s)=>{if(node)node.textContent=s};
function dropdown(field,title,values){
  return `<label class="select"><select data-filter="${field}" aria-label="${title}">${values.map(([k,v])=>`<option value="${attr(k)}" ${options[field]===String(k)?'selected':''}>${attr(v)}</option>`).join('')}</select>${icon('down')}</label>`;
}
function browse(title,items){
  const hasFilters=!['lista','jatka','haku'].includes(view);
  const genreChoices=genres.filter(g=>items.some(m=>m.genres.includes(g)));
  const filters=hasFilters?[
    genreChoices.length>1&&!view.startsWith('genre/')?dropdown('genre','Genre',[['','Kaikki genret'],...genreChoices.map(g=>[g,g])]):'',
    items.some(free)&&!items.every(free)?dropdown('access','Saatavuus',[['','Kaikki elokuvat'],['free','Ilmaiset'],['service','Katselupalvelut']]):'',
    view==='ilmaiset'?dropdown('source','Lähde',[['','Kaikki lähteet'],['vod','Elonet'],['film','YouTube'],['video','Blender Studio']]):'',
    dropdown('order','Järjestys',[['','Suositellut'],['new','Uusimmat'],['old','Vanhimmat'],['abc','Nimi A–Ö'],...(items.some(m=>m.rating)?[['rating','Arvosana']]:[])])
  ].join(''):'';
  main.innerHTML=`<section class="wrap library">
    <div class="browsing"><h1>${attr(title)}</h1>${items.length>1&&hasFilters?'<button class="btn shuffle" data-random>'+icon('dice')+'Arvo elokuva</button>':''}</div>
    ${filters?'<div class="filters">'+filters+'</div>':''}
    <p id="count" aria-live="polite"></p><div class="cards" id="results"></div>
    <div id="end"></div></section>`;
  filtered=items.filter(m=>(!options.genre||m.genres.includes(options.genre))&&(!options.access||free(m)===(options.access==='free'))&&(!options.source||m[options.source]));
  const sort={
    new:(a,b)=>b.year-a.year,old:(a,b)=>(a.year||9999)-(b.year||9999),
    rating:(a,b)=>(b.rating||0)-(a.rating||0),abc:(a,b)=>label(a).localeCompare(label(b),'fi')
  }[options.order];
  if(sort)filtered.sort(sort);
  $('#count').textContent=filtered.length?filtered.length+' '+(filtered.length===1?'elokuva':'elokuvaa'):'';
  if(!filtered.length&&view!=='haku'){
    $('#end').innerHTML=view==='lista'?
      '<div class="empty">'+icon('bookmark')+'<h2>Oma lista on vielä tyhjä</h2><p>Lisää leffa listalle sen omista tiedoista. Lista säilyy tässä selaimessa.</p><a class="btn primary" href="#elokuvat">Selaa elokuvia</a></div>':
      '<div class="empty"><p>Näillä valinnoilla ei löytynyt elokuvia.</p><button class="btn" data-reset>Tyhjennä suodattimet</button></div>';
  } else showPage(true);
}
function showPage(reset){
  if(reset){$('#results').replaceChildren();page=0}
  const batch=filtered.slice(page,page+30);
  $('#results').insertAdjacentHTML('beforeend',batch.map(card).join(''));
  page+=batch.length;
  $('#end').innerHTML=page<filtered.length?'<button class="btn" data-more>Näytä lisää</button>':'';
}
const genreNames={'Sci-Fi':'Scifi',Drama:'Draama',Action:'Toiminta',Horror:'Kauhu',Thriller:'Trilleri',Adventure:'Seikkailu',Fantasy:'Fantasia',Comedy:'Komedia',Family:'Perhe',Documentary:'Dokumentti',Romance:'Romantiikka',Mystery:'Mysteeri',Crime:'Rikos',Animation:'Animaatio',Biography:'Elämäkerta',War:'Sota',History:'Historia',Sport:'Urheilu',Music:'Musiikki',Short:'Lyhytelokuva'};
function fromRemote(r){
  const id=r.imdb_id||r.id;
  if(r.type!=='movie'||!/^tt\d{5,12}$/.test(id)||typeof r.name!=='string')return;
  const item=byId(id);
  if(item&&!item.remote)return item;
  const trailer=r.trailers?.find(x=>/^[\w-]{11}$/.test(x.source))?.source;
  const m={id,title:r.name,year:parseInt(r.year||r.releaseInfo)||0,genres:(r.genre||[]).map(g=>genreNames[g]||g),min:parseInt(r.runtime)||0,rating:parseFloat(r.imdbRating)||0,
    director:r.director?.join(', '),cast:r.cast?.slice(0,4).join(', '),trailer,remote:true};
  if(item?.complete)return item;
  listById.set(id,m);
  return m;
}
async function requestJSON(url,signal){
  const r=await fetch(url,{signal,credentials:'omit'});
  if(!r.ok)throw Error('Palvelu ei vastaa');
  return r.json();
}
function cancelSearch(){
  clearTimeout(searchTimer);
  request?.abort();
}
function findFilms(q){
  cancelSearch();
  const key=flat(q)||q.toLowerCase(),terms=key.split(' ');
  const match=m=>flat([label(m),m.title,m.alias,m.director,m.cast,m.year].filter(Boolean).join(' '));
  const score=m=>[label(m),m.title].some(t=>flat(t)===key)?2:[label(m),m.title].some(t=>flat(t).startsWith(key))?1:0;
  let found=local.filter(m=>terms.every(t=>match(m).includes(t))||label(m).toLowerCase().includes(q.toLowerCase())).sort((a,b)=>score(b)-score(a));
  const title='Hakutulokset haulle ”'+q+'”';
  browse(title,found);
  const tail=()=>'<div class="external-search">'+external(jwSearch(q),'Hae myös JustWatchista','textlink')+'</div>';
  if(q.length<2){$('#end').insertAdjacentHTML('beforeend',tail());return}
  $('#count').textContent=(found.length?found.length+' omassa valikoimassa. ':'')+'Haetaan lisää elokuvia…';
  request=new AbortController();
  const signal=request.signal;
  searchTimer=setTimeout(async()=>{
    let failure=false;
    try{
      const data=await requestJSON(cbase+'catalog/movie/top/search='+encodeURIComponent(q)+'.json',AbortSignal.any([signal,AbortSignal.timeout(8500)]));
      if(signal.aborted)return;
      const more=data.metas.map(fromRemote).filter(Boolean).filter(m=>!found.some(x=>x.alias===m.title&&m.year===x.year));
      found=uniq([...found.filter(m=>score(m)>0),...more,...found]);
    }catch{failure=true}
    if(signal.aborted||query.value.trim()!==q)return;
    browse(title,found);
    if(failure)$('#count').textContent='Laajempi haku ei vastaa. Näytetään oman valikoiman osumat.';
    if(!found.length)$('#results').innerHTML='<p class="nothing">Ei osumia. Kokeile alkuperäistä nimeä tai lyhyempää hakusanaa.</p>';
    $('#end').insertAdjacentHTML('beforeend',tail());
  },330);
}
function closeGenres(){
  $('#genrelist').hidden=true;
  $('#genres').setAttribute('aria-expanded','false');
}
function render(){
  const q=query.value.trim();
  const section=location.hash.slice(1)||'koti';
  view=q?'haku':section;
  if(!(Object.hasOwn(groups,view)||['haku','koti','lista','elokuvat','jatka'].includes(view)||view.startsWith('genre/')))view='koti';
  if(!q)cancelSearch();
  document.body.classList.toggle('home',view==='koti');
  $$('nav>a,.my').forEach(a=>a.hash==='#'+view?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
  $('#clear').hidden=!q&&!document.body.classList.contains('searching');
  $('kbd').hidden=!!q;
  if(view==='jatka'){
    const pending=shorts.filter(m=>progress[m.id]?.time>0);
    if(pending.length)groups.jatka=['Jatka katselua',pending];
    else view='koti';
  }
  if(view==='koti')home();
  else if(view==='haku')findFilms(q);
  else if(view==='lista')browse('Oma lista',Array.from(saved.values()).reverse());
  else if(view==='elokuvat')browse('Elokuvat',local);
  else if(view.startsWith('genre/')){
    const name=genres.find(g=>encodeURIComponent(g)===view.slice(6)||g===view.slice(6))||'Toiminta';
    browse(name,local.filter(m=>m.genres.includes(name)));
  } else browse(...groups[view]);
  document.title=($('h1',main)?.textContent||'Elokuvat')+' – Kino';
}
function resetNav(){
  query.value='';
  options={};
  closeGenres();
  document.body.classList.remove('searching');
  if(modal.open)modal.close();
  window.scrollTo(0,0);
  render();
}
function focusSearch(){
  document.body.classList.add('searching');
  $('#clear').hidden=false;
  query.focus();query.select();
}
function exitSearch(){
  query.blur();
  resetNav();
}
$('#find').onclick=focusSearch;
$('#clear').onclick=exitSearch;
query.addEventListener('input',()=>{
  options={};
  window.scrollTo(0,0);
  render();
});
query.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();query.blur()}});
window.addEventListener('hashchange',resetNav);
window.addEventListener('scroll',()=>$('#head').classList.toggle('solid',window.scrollY>35),{passive:true});
main.addEventListener('change',e=>{
  if(e.target.dataset.filter){
    options[e.target.dataset.filter]=e.target.value;
    render();
    $('[data-filter="'+e.target.dataset.filter+'"]')?.focus({preventScroll:true});
  }
});

const closeBtn='<button class="circle close" data-close aria-label="Sulje">'+icon('x')+'</button>';
function dialog(html,kind=''){
  $('video',modal)?.pause();
  modal.className=kind;
  modal.innerHTML=closeBtn+html;
  if(!modal.open)modal.showModal();
  modal.scrollTop=0;
  $('.close',modal).focus({preventScroll:true});
}
function watchOptions(m){
  if(free(m))return '';
  const provider=m.watch?.length?m.watch.map(([name,type,url])=>external(url,'<strong>'+attr(name)+'</strong><span>'+attr(type)+icon('right')+'</span>')).join(''):'';
  const link=external(m.jw||jwSearch(m.title),'JustWatch'+icon('right'),'textlink');
  return `<div class="between"><h3>Katselu Suomessa</h3>${link}</div>
    ${provider?'<div class="providers">'+provider+'</div><p class="note">Saatavuus voi muuttua. Tarkista hinta palvelusta ennen tilaamista.</p>':
    '<div class="providers">'+external(jwSearch(m.title),'<strong>Hae katselupaikat</strong><span>JustWatch'+icon('right')+'</span>')+external('https://areena.yle.fi/hae?q='+encodeURIComponent(label(m)),'<strong>Hae Yle Areenasta</strong><span>Haku'+icon('right')+'</span>')+'</div>'}`;
}
const recordURL=m=>'https://elonet.finna.fi/Record/kavi.elonet_elokuva_'+m.id.slice(2);
const ytURL=id=>'https://www.youtube.com/watch?v='+id;
const ytEmbed=id=>'https://www.youtube-nocookie.com/embed/'+id+'?autoplay=1&rel=0&playsinline=1';
function sourceLink(m,trailer=false){
  if(trailer||m.film)return external(ytURL(trailer?m.trailer:m.film),'Avaa YouTubessa','textlink');
  if(m.vod)return external(recordURL(m),'Avaa Elonetissa','textlink');
  return external(m.source,'Avaa Blender Studiossa','textlink');
}
function details(m){
  const source=m.vod?'Elonet':m.video?'Blender Studio':'YouTube';
  const play=free(m)?`<button class="btn primary" data-play="${m.id}">${icon('play')}${progress[m.id]?.time?'Jatka katselua':'Katso ilmaiseksi'}</button>`:
    m.trailer?`<button class="btn" data-trailer="${m.id}">${icon('play')}Traileri</button>`:'';
  const showArt=m.vod?poster(m):scene(m);
  const age=m.warnings?.length?m.warnings.join(' · '):'';
  const info=[['Ohjaus',m.director],['Näyttelijät',m.cast],['Sisältö',age]].filter(x=>x[1]).map(([k,v])=>'<p class="byline"><span>'+k+'</span>'+attr(v)+'</p>').join('');
  return `<div class="detail">
    <div class="detail-art ${m.vod?'vintage':''}"><img src="${attr(showArt)}" alt=""></div>
    <div class="detail-body">
      <h2 id="modal-title">${attr(label(m))}</h2>
      ${m.fi?'<div class="original">'+attr(m.title)+'</div>':''}${meta(m)}
      ${blurbs[m.id]?'<p class="plot">'+attr(blurbs[m.id])+'</p>':''}
      <div class="actions">${play}${listButton(m)}</div>
      ${watchOptions(m)}
      ${free(m)?'<div class="between credit"><strong>'+source+'</strong>'+sourceLink(m)+'</div>':''}
      ${info}
      ${m.remote&&!m.complete?'<p class="note" id="loading">Haetaan elokuvan tietoja…</p>':''}
      ${m.id.startsWith('tt')?external('https://www.imdb.com/title/'+m.id+'/','IMDb'+icon('right'),'textlink imdb'):''}
    </div></div>`;
}
async function openMovie(m){
  dialog(details(m),'movie');
  modal.dataset.id=m.id;
  if(!m.remote||m.complete)return;
  try{
    const r=await requestJSON(cbase+'meta/movie/'+m.id+'.json',AbortSignal.timeout(8000));
    if((r.meta?.imdb_id||r.meta?.id)!==m.id)throw Error();
    const item=fromRemote(r.meta);
    item.complete=true;
    if(saved.has(item.id))saved.set(item.id,item);
    if(modal.open&&modal.classList.contains('movie')&&modal.dataset.id===m.id)dialog(details(item),'movie');
  }catch{if(modal.dataset.id===m.id)statusText($('#loading'),'Lisätietoja ei juuri nyt löytynyt.')}
}
function playMovie(m,trailer=false){
  const name=label(m)+(trailer?' – traileri':'');
  const src=trailer?ytEmbed(m.trailer):m.vod?'https://players.icareus.com/elonet/embed/vod/'+m.vod:m.film?ytEmbed(m.film):'';
  const player=src?`<iframe src="${attr(src)}" title="${attr(name)}" allow="autoplay; fullscreen; encrypted-media; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`:
    `<video controls playsinline autoplay preload="auto" poster="${attr(m.still)}" src="${attr(m.video)}"></video>`;
  dialog(`<div class="watching"><h2 id="modal-title">${attr(name)}</h2>
    ${player}<p id="player-msg" role="status"></p>
    <div class="between"><button class="textlink" data-return="${m.id}">${icon('left')}Elokuvan tiedot</button>${sourceLink(m,trailer)}</div></div>`,'player');
  const video=$('video',modal);
  if(!video)return;
  const storePosition=()=>{
    if(!Number.isFinite(video.duration)||!video.currentTime)return;
    const time=video.currentTime;
    if(video.duration-time<3 || time<2)delete progress[m.id];
    else progress[m.id]={time,fraction:time/video.duration,when:Date.now()};
    persist('position',progress);
  };
  video.addEventListener('loadedmetadata',()=>{
    const time=progress[m.id]?.time;
    if(time>0&&time<video.duration-3)video.currentTime=time;
  },{once:true});
  video.addEventListener('timeupdate',()=>{if(Math.floor(video.currentTime)%3===0)storePosition()});
  video.addEventListener('pause',storePosition);
  video.addEventListener('ended',storePosition);
  video.addEventListener('error',()=>statusText($('#player-msg'),'Video ei latautunut. Kokeile alla olevaa Blender Studion linkkiä.'));
}
function about(){
  dialog(`<div class="about"><h2 id="modal-title">Tietoa Kinosta</h2>
    <p>Ilmaiset-osiosta löydät elokuvia, jotka voit avata tämän sivun soittimessa. Muista elokuvista näet katselupalvelut tai pääset etsimään niitä. Palvelut saattavat vaatia kirjautumisen, tilauksen tai vuokramaksun.</p>
    <h3>Elokuvat ja tiedot</h3>
    <p>Kotimaiset elokuvat tarjoaa ${external('https://elonet.finna.fi/','Elonet')} (Taide- ja kulttuurivirasto, ${external('https://www.finna.fi/','Finna')}). Lyhytelokuvien lähde on ${external('https://studio.blender.org/films/','Blender Studio')}. YouTube-elokuvat ja trailerit toistuvat julkaisijan omassa soittimessa. Osa videoista voi olla aluerajattuja.</p>
    <p>Elokuvahaku ja IMDb-arvosanat tulevat Cinemetasta. Kuvat ovat peräisin Metahubista, TMDB:stä, Finnasta ja Blender Studiolta. Kuvien ja elokuvien oikeudet kuuluvat niiden tekijöille ja oikeudenhaltijoille.</p>
    <p>Katselupaikkojen lähde on ${external('https://www.justwatch.com/fi','JustWatch Suomi')}. Suorat linkit on koottu 14.12.2026. Ajantasaisen tilanteen voit tarkistaa elokuvan JustWatch-linkistä.</p>
    <h3>Omat tiedot</h3><p>Oma lista ja Blender-videoiden katselukohdat tallentuvat tähän selaimeen. Haku lähettää hakusanat Cinemetalle. Kuvien ja videoiden lataus yhdistää ulkoisiin palveluihin.</p></div>`);
}
$('#about').onclick=about;
modal.addEventListener('close',()=>{
  const playing=modal.classList.contains('player');
  $('video',modal)?.pause();
  modal.replaceChildren();
  if(playing&&view==='koti')home();
  if(playing&&view!=='koti'&&view!=='jatka') {
    $$('.card.short').forEach(el=>{
      const m=byId($('[data-open]',el).dataset.open);
      el.outerHTML=card(m,0);
    });
  }
  if(playing&&view==='jatka'){
    groups.jatka[1]=shorts.filter(m=>progress[m.id]?.time>0);
    if(!groups.jatka[1].length)location.hash='koti';else render();
  }
});
modal.addEventListener('click',e=>{if(e.target===modal)modal.close()});
document.addEventListener('click',e=>{
  const b=e.target.closest('button,a');
  if(!e.target.closest('.genrebox'))closeGenres();
  if(!b)return;
  const d=b.dataset;
  if(b.id==='genres'){
    const open=$('#genrelist').hidden;
    $('#genrelist').hidden=!open;
    b.setAttribute('aria-expanded',String(open));
  }
  else if(b.matches('a[href^="#"]')&&b.hash===location.hash){e.preventDefault();resetNav()}
  else if(d.save)toggle(byId(d.save));
  else if(d.open||d.return)openMovie(byId(d.open||d.return));
  else if(d.play||d.trailer)playMovie(byId(d.play||d.trailer),Boolean(d.trailer));
  else if('close' in d)modal.close();
  else if('reset' in d){options={};render()}
  else if('random' in d){if(filtered.length)openMovie(filtered[Math.floor(Math.random()*filtered.length)]);else toast('Valitse ensin toinen suodatin')}
  else if('more' in d)showPage(false);
  else if(d.slide)setSlide(d.slide==='prev'?slide-1:d.slide==='next'?slide+1:Number(d.slide));
  else if(d.scroll){
    const row=$('.rail',b.parentNode);
    row.scrollBy({left:(row.clientWidth+6)*Number(d.scroll),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  }
});
document.addEventListener('keydown',e=>{
  if(modal.open)return;
  if(e.key==='Escape'){
    if(!$('#genrelist').hidden){closeGenres();$('#genres').focus()}
    else if(query.value||document.activeElement===query||document.body.classList.contains('searching'))exitSearch();
    return;
  }
  if(e.target.matches('input,select')||e.ctrlKey||e.altKey||e.metaKey)return;
  if(e.key==='/'){e.preventDefault();focusSearch()}
  else if(view==='koti'&&scrollY<100&&!e.target.closest('.rail')){
    if(e.key==='ArrowRight')setSlide(slide+1);
    if(e.key==='ArrowLeft')setSlide(slide-1);
  }
});
resetNav();

