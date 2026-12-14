'use strict';

// The catalog has its own keys. Only pass validated IMDb or TMDB IDs to the player.
const vidPlayer=(()=>{
  const origin='https://vidsrc.sh';
  const imdb=id=>typeof id==='string'&&/^tt\d{5,12}$/.test(id);
  const valid=id=>imdb(id)||(typeof id==='string'&&/^[1-9]\d{0,9}$/.test(id));
  const number=n=>Number.isSafeInteger(n)&&n>=1&&n<=99999;
  const overrides=new Map();
  let activeSearch;

  function initial(m){
    if(imdb(m.id))return m.id;
    return [titleIds[m.id],m.imdb].find(imdb);
  }
  function identifier(m){
    return overrides.get(m.id)||initial(m);
  }
  function url(m,id,ep){
    if(!valid(id))throw Error('Virheellinen tunniste');
    const base=origin+'/embed/'+(m.series?'tv/':'movie/')+id;
    if(!ep)return base;
    if(!m.series||!number(ep.s)||!number(ep.n))throw Error('Virheellinen jakso');
    return base+'/'+ep.s+'/'+ep.n;
  }
  function launch(m,e,content,cls,caption){
    return `<button type="button" class="${cls}" data-vs="${m.id}"${epData(e)} aria-label="${attr(caption)}">${content}</button>`;
  }
  function button(m){
    const text=free(m)?'VidSrc':'Katso tässä';
    return launch(m,null,icon('play')+text,'btn vs-open'+(free(m)?'':' primary'),text);
  }
  function episodeButton(m,e,content=''){
    const caption='VidSrc · '+stamp(e)+' '+(e.name||'');
    return launch(m,e,content+'<span>'+icon('play')+'VidSrc</span>',content?'ep vs-line':'vs-ep',caption);
  }
  function picker(m){
    if(!m.series)return '';
    return `<details class="vs-picker">
      <summary>Valitse kausi ja jakso numerolla</summary>
      <form class="vs-controls" data-numbers="${m.id}">
        <label>Kausi <input name="season" type="number" inputmode="numeric" min="1" max="99999" value="1" required></label>
        <label>Jakso <input name="episode" type="number" inputmode="numeric" min="1" max="99999" value="1" required></label>
        <button class="btn" type="submit">${icon('play')}VidSrc</button>
      </form>
    </details>`;
  }
  function epData(e){
    return e?` data-season="${e.s}" data-episode="${e.n}"`:'';
  }
  function episode(d){
    if(!d.season&&!d.episode)return null;
    const s=Number(d.season),n=Number(d.episode);
    if(!number(s)||!number(n))throw Error('Virheellinen jakso');
    return {s,n};
  }
  function track(m,e){
    if(!e)return;
    seasons.set(m.id,e.s);
    episodeHistory[m.id]=stamp(e);
    persist('episodes',episodeHistory);
  }
  function remember(m,id,e){
    if(!valid(id))return;
    if(id===initial(m))overrides.delete(m.id);
    else overrides.set(m.id,id);
    persist('source-ids',Object.fromEntries(overrides));
    open(m,e);
  }
  // Bind availability checks and player events to the currently visible dialog.
  let session;
  const qualities=/^(?:[1-9]\d{2,3}p|4K|8K|DVD|HD|CAM|SD)$/i;
  function stop(){
    session?.controller.abort();
    session=null;
    activeSearch?.abort();
  }
  function isCurrent(s){
    return session===s&&modal.open&&s.stage.isConnected&&!s.controller.signal.aborted;
  }
  function alternate(m,e){
    if(!m.series&&free(m)){
      return `<button class="textlink vs-alternate" data-play="${m.id}">${icon('play')}${attr(source(m))}</button>`;
    }
    const index=m.episodes?.findIndex(x=>e?x.s===e.s&&x.n===e.n:true)??-1;
    if(index<0)return '';
    const match=m.episodes[index];
    const label=source(match)+(e?'':' · '+stamp(match));
    return `<button class="textlink vs-alternate" data-show="${m.id}" data-ep="${index}">${icon('play')}${attr(label)}</button>`;
  }
  function next(m,e){
    if(!e)return '';
    const item=epList(m).find(x=>x.s===e.s&&x.n===e.n+1);
    return item?launch(m,item,'Seuraava jakso'+icon('right'),'textlink next-ep','Seuraava jakso'):'';
  }
  function caption(m,e){
    const extra=e&&epList(m).find(x=>x.s===e.s&&x.n===e.n);
    return [label(m),e&&stamp(e),extra?.name].filter(Boolean).join(' · ');
  }
  function view(m,e){
    return `<div class="watching inline-watch">
      <h2 id="modal-title">${attr(caption(m,e))}</h2>
      <div id="vs-stage" class="vs-stage" aria-busy="true">
        <div class="vs-loading" role="status">${icon('film')}Tarkistetaan saatavuutta…</div>
      </div>
      <div class="between vs-bar">
        <button class="textlink" data-return="${m.id}">${icon('left')}${m.series?'Sarjan tiedot':'Elokuvan tiedot'}</button>
        <div class="vs-source"><strong>VidSrc</strong><span id="vs-quality"></span>${alternate(m,e)}</div>
        ${next(m,e)}
      </div>
      <div class="vs-support"><p class="note" role="status" id="vs-message"></p>
        <button class="textlink" data-identify="${m.id}"${epData(e)}>Vaihda tunniste</button>
      </div>
    </div>`;
  }
  function unavailable(s){
    if(!isCurrent(s))return;
    s.stage.setAttribute('aria-busy','false');
    s.stage.innerHTML=`<div class="vs-unavailable"><h3>Videota ei löytynyt</h3>
      <p>${s.e?'Tätä jaksoa':'Tätä nimikettä'} ei tällä hetkellä löydy VidSrc-palvelusta.</p>
      <button class="btn" data-return="${s.m.id}">Muut katseluvaihtoehdot</button></div>`;
    statusText($('#vs-message',modal),'Tarkista myös nimikkeen tunniste.');
  }
  async function check(s){
    const url=s.src.replace('/embed/','/info/')+'.json';
    try{
      const response=await fetch(url,{
        credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',
        signal:AbortSignal.any([s.controller.signal,AbortSignal.timeout(3500)])
      });
      const info=await response.json();
      if(response.status===404&&info.status_code===404)return false;
      if(!response.ok||info.status_code!==200)return null;
      const expected=s.e?'episode':s.m.series?'tv':'movie';
      if(info.type!==expected||String(imdb(s.id)?info.imdb_id:info.tmdb_id)!==s.id)return null;
      if(s.e&&(Number(info.episode)!==s.e.n||Number(info.season)!==s.e.s))return null;
      return info;
    }catch{return null}
  }
  function mount(s,info){
    if(!isCurrent(s))return;
    if(info===false){unavailable(s);return}
    const frame=document.createElement('iframe');
    const src=new URL(s.src);
    src.searchParams.set('ds_lang','fi,en');
    frame.title='VidSrc · '+$('#modal-title',modal).textContent;
    // Apply before navigation. Nested players inherit the restrictions on
    // pop-ups, downloads, custom protocols and navigating the top page.
    frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-presentation');
    frame.allow='autoplay; fullscreen; encrypted-media; picture-in-picture; camera \'none\'; microphone \'none\'; geolocation \'none\'; payment \'none\'; clipboard-read \'none\'; clipboard-write \'none\'';
    frame.allowFullscreen=true;
    frame.referrerPolicy='strict-origin-when-cross-origin';
    frame.src=src.href;
    s.frame=frame;
    s.stage.replaceChildren(frame);
    s.stage.setAttribute('aria-busy','false');
    if(qualities.test(info?.quality))statusText($('#vs-quality',modal),info.quality);
    const tip=$('.vs-alternate',modal)?'Jos VidSrc estää toiston, vaihda lähdettä yllä.':'Jos VidSrc estää toiston, kokeile muita vaihtoehtoja nimikkeen tiedoista.';
    statusText($('#vs-message',modal),info?tip:'Saatavuutta ei voitu tarkistaa. Kokeile toistoa soittimesta.');
    if(s.e)track(s.m,s.e);
  }
  function syncEpisode(s,e){
    if(s.e?.s===e.s&&s.e.n===e.n)return;
    s.e=e;
    const title=caption(s.m,e);
    $('#modal-title',modal).textContent=title;
    s.frame.title='VidSrc · '+title;
    const change=$('[data-identify]',modal);
    change.dataset.season=e.s;
    change.dataset.episode=e.n;
    const bar=$('.vs-bar',modal);
    $('.vs-alternate',bar)?.remove();
    $('.next-ep',bar)?.remove();
    $('.vs-source',bar).insertAdjacentHTML('beforeend',alternate(s.m,e));
    bar.insertAdjacentHTML('beforeend',next(s.m,e));
    statusText($('#vs-quality',bar),'');
    track(s.m,e);
  }
  function playerEvent(event){
    const s=session;
    if(!s||!isCurrent(s)||!s.frame?.isConnected||event.origin!==origin||event.source!==s.frame.contentWindow)return;
    const message=event.data;
    if(message?.type==='MEDIA_NOT_FOUND'){unavailable(s);return}
    if(message?.type!=='PLAYER_EVENT')return;
    const data=message.data;
    const info=data?.player_info;
    if(!info||String(imdb(s.id)?info.imdb:info.tmdb)!==s.id)return;
    if(data.player_status==='playing'){
      statusText($('#vs-message',modal),'');
      if(s.m.series&&number(info.season)&&number(info.episode)){
        syncEpisode(s,{s:info.season,n:info.episode});
      }
    }
  }
  async function open(m,e=null){
    if(!m)return;
    const id=identifier(m);
    if(!id)return identify(m,e);
    const src=url(m,id,e);
    dialog(view(m,e),'player');
    modal.dataset.id=m.id;
    const s={m,id,e,src,controller:new AbortController(),stage:$('#vs-stage',modal)};
    session=s;
    mount(s,await check(s));
  }
  async function search(m,q){
    activeSearch?.abort();
    const controller=new AbortController();
    activeSearch=controller;
    const output=$('#vs-results',modal);
    if(!output)return;
    output.textContent='Haetaan nimikkeitä…';
    try{
      const data=await requestJSON(searchURL(kindOf(m),q),AbortSignal.any([controller.signal,AbortSignal.timeout(9000)]));
      if(!output.isConnected||controller.signal.aborted)return;
      const matches=(data.metas||[]).filter(r=>r.type===kindOf(m)&&typeof r.name==='string'&&imdb(r.imdb_id||r.id))
        .map(r=>({name:r.name,id:r.imdb_id||r.id,year:parseInt(r.year||r.releaseInfo)||0}))
        .sort((a,b)=>Math.abs(a.year-m.year)-Math.abs(b.year-m.year)).slice(0,12);
      output.innerHTML=matches.length?matches.map(r=>`<button type="button" class="ep" data-match="${r.id}"><span class="ep-name">${attr(r.name)} ${r.year||''}<small>${r.id}</small></span>${icon('play')}</button>`).join(''):
        'Ei osumia. Kokeile alkuperäistä nimeä tai syötä tunniste.';
    }catch{
      if(!controller.signal.aborted)output.textContent='Haku ei vastaa. Voit syöttää tunnisteen suoraan.';
    }
  }
  function identify(m,e=null){
    const id=identifier(m);
    const q=m.alias||label(m);
    dialog(`<section class="about vs-identify" id="vs-lookup" data-item="${m.id}"${epData(e)}>
      <h2 id="modal-title">${attr(label(m))}${m.year?' ('+m.year+')':''}${e?' · '+stamp(e):''}</h2>
      <p>${id?'Voit vaihtaa nimikkeen, jos soitin avasi väärän videon.':'Tunnistetta ei löytynyt automaattisesti.'} Valitse oikea ${m.series?'sarja':'elokuva'} VidSrc-soittimeen. Valinta tallentuu tähän selaimeen.</p>
      <form id="vs-query"><label>${m.series?'Sarjan':'Elokuvan'} nimi<input name="term" value="${attr(q)}" required maxlength="160" autocomplete="off"></label><button class="btn" type="submit">Hae</button></form>
      <div class="episodes" id="vs-results" aria-live="polite"></div>
      <form id="vs-id"><label>IMDb- tai TMDB-tunniste<input name="identifier" placeholder="tt1234567 tai 12345" value="${id||''}" required maxlength="14" autocomplete="off" pattern="tt[0-9]{5,12}|[1-9][0-9]{0,9}"></label>
        <button class="btn primary" type="submit">Avaa</button></form>
      <div class="between"><button class="textlink" data-return="${m.id}">${icon('left')}Takaisin</button>
      ${overrides.has(m.id)&&initial(m)?`<button class="textlink" data-match="${initial(m)}">Palauta alkuperäinen</button>`:''}</div>
    </section>`,'movie');
    modal.dataset.id=m.id;
    search(m,q);
  }
  function init(){
    for(const [key,value] of Object.entries(read('source-ids',{}))){
      if(/^(tt|fi|bl|tv|tm|ts)\d+$/.test(key)&&valid(value))overrides.set(key,value);
    }
    modal.addEventListener('click',event=>{
      const control=event.target.closest('button,a');
      if(!control)return;
      const d=control.dataset;
      if(d.vs)open(byId(d.vs),episode(d));
      else if(d.identify)identify(byId(d.identify),episode(d));
      else if(d.match){
        const {dataset}=control.closest('#vs-lookup');
        remember(byId(dataset.item),d.match,episode(dataset));
      }
    });
    modal.addEventListener('submit',event=>{
      const form=event.target;
      event.preventDefault();
      const fields=new FormData(form);
      if(form.dataset.numbers){
        const m=byId(form.dataset.numbers);
        const ep=episode(Object.fromEntries(fields));
        open(m,ep);
        return;
      }
      const root=form.closest('#vs-lookup');
      if(!root)return;
      const m=byId(root.dataset.item);
      if(form.id==='vs-id')remember(m,fields.get('identifier').trim(),episode(root.dataset));
      if(form.id==='vs-query')search(m,fields.get('term').trim());
    });
    modal.addEventListener('close',stop);
    window.addEventListener('message',playerEvent);
  }
  return {init,stop,identifier,button,episodeButton,picker,url};
})();
