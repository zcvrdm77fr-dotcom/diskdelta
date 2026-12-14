'use strict';

// This entry point is only included by the regular edition, never by Maxfast.
(()=>{
  const slot=document.getElementById('partner-slot');
  if(!slot||window.top!==window)return;
  const notice=slot.querySelector('#partner');
  const message=notice.querySelector('[role="status"]');
  const skip=notice.querySelector('a');
  const key='kino.v1.fastfishin.next';
  let next=false;
  function paint(){
    notice.toggleAttribute('data-next',next);
    message.textContent=next?'Seuraava klikkaus vie sivulle fastfishin.com':'Joka toinen klikkaus vie sivulle fastfishin.com';
    skip.href='./maxfast/'+location.hash;
  }
  function load(){
    try{next=sessionStorage.getItem(key)==='1'}catch{}
    paint();
  }
  function setNext(value){
    next=value;
    try{sessionStorage.setItem(key,value?'1':'0')}catch{}
    paint();
  }

  // The dialog makes the rest of the document inert. Keep the notice and
  // the route without redirects visible and reachable inside it as well.
  function place(){
    const parent=modal.open?modal:slot;
    if(notice.parentNode!==parent)parent.prepend(notice);
  }
  new MutationObserver(place).observe(modal,{childList:true,attributes:true,attributeFilter:['open']});
  load();
  slot.hidden=false;
  window.addEventListener('hashchange',paint);

  // A browser that discards the page on departure must still let the
  // visitor go Back to the title they had open, without auto-playing it.
  function rememberView(){
    const selected=modal.open&&modal.querySelector('.detail, .watching, #vs-lookup')&&byId(modal.dataset.id);
    const back={query:query.value,scroll:window.scrollY};
    if(selected){
      back.id=selected.id;
      back.season=seasons.get(selected.id);
      if(selected.remote)back.remote={title:selected.title,year:selected.year,series:!!selected.series};
    }
    try{history.replaceState({...history.state,kinoReturn:back},'')}catch{}
  }
  window.addEventListener('pageshow',event=>{
    load();
    const back=history.state?.kinoReturn;
    if(!back)return;
    const state={...history.state};
    delete state.kinoReturn;
    try{history.replaceState(state,'')}catch{}
    if(event.persisted||performance.getEntriesByType('navigation')[0]?.type!=='back_forward')return;
    if(back.query){query.value=back.query;render()}
    window.scrollTo(0,back.scroll);
    if(!back.id)return;
    if(!byId(back.id)&&back.remote&&/^tt\d{5,12}$/.test(back.id)){
      listById.set(back.id,{...back.remote,id:back.id,genres:[],remote:true});
    }
    if(back.season)seasons.set(back.id,back.season);
    if(byId(back.id))openMovie(byId(back.id));
  });

  window.addEventListener('click',event=>{
    if(!event.isTrusted||event.defaultPrevented||event.button!==0||
       event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    const el=event.target;
    if(!(el instanceof Element)||el.closest('#partner,video,audio,iframe'))return;
    // A label forwards its activation to its control as a second click.
    const label=el.closest('label');
    if(label?.control&&!label.control.contains(el))return;
    if(!next){setNext(true);return}
    event.preventDefault();
    event.stopImmediatePropagation();
    setNext(false);
    rememberView();
    window.location.assign('https://fastfishin.com/');
  },true);
})();
