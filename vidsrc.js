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
    const id=identifier(m);
    const attrs=`class="${cls}" data-vs="${m.id}"${epData(e)} aria-label="${attr(caption)}"`;
    if(!id)return `<button type="button" ${attrs}>${content}</button>`;
    return `<a ${attrs} href="${attr(url(m,id,e))}" target="_blank" rel="noopener noreferrer" title="Avautuu uuteen välilehteen">${content}</a>`;
  }
  function button(m){
    const text=free(m)?'VidSrc':'Avaa VidSrc';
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
    track(m,e);
    window.open(url(m,id,e),'_blank','noopener,noreferrer');
    openMovie(m);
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
      if(d.vs){
        const m=byId(d.vs),ep=episode(d);
        if(control.tagName==='A')track(m,ep);
        else identify(m,ep);
      }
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
        const id=identifier(m);
        if(!id)return identify(m,ep);
        track(m,ep);
        window.open(url(m,id,ep),'_blank','noopener,noreferrer');
        return;
      }
      const root=form.closest('#vs-lookup');
      if(!root)return;
      const m=byId(root.dataset.item);
      if(form.id==='vs-id')remember(m,fields.get('identifier').trim(),episode(root.dataset));
      if(form.id==='vs-query')search(m,fields.get('term').trim());
    });
    modal.addEventListener('close',()=>activeSearch?.abort());
  }
  return {init,identifier,button,episodeButton,picker,url};
})();
