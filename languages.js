(() => {
 const $=s=>document.querySelector(s);
 const texts={
 en:['Language','Try a workout','Buy once. No subscription.','Back','Get Kelani on Google Play','Interactive Kelani workout','Sample data only. Your own workouts stay untouched.','Beat your <span>best triple</span>','Try logging a squat set in Kelani.','Your best squat for three reps is 105 kg. Close the preview and tap the red <strong>3</strong> under <strong>112.5 kg</strong> to see your new record and rest timer.'],
 nl:['Taal','Probeer een workout','Betaal één keer. Geen abonnement.','Terug','Haal Kelani op Google Play','Interactieve voorbeeldtraining','Je traint met voorbeeldgegevens. Je eigen workouts blijven ongewijzigd.','Verbeter je <span>squatrecord</span>','Registreer een set squats in Kelani.','Je record voor drie herhalingen is 105 kg. Sluit de melding en tik op de rode <strong>3</strong> onder <strong>112.5 kg</strong>. Je ziet meteen je nieuwe record en de rusttimer.'],
 ca:['Idioma','Prova un entrenament','Paga una sola vegada. Sense subscripció.','Torna','Descarrega Kelani a Google Play','Entrenament interactiu de mostra','Les dades són de mostra. Els teus entrenaments no es modifiquen.','Supera el teu <span>rècord d’esquat</span>','Registra una sèrie d’esquats a Kelani.','El teu rècord de tres repeticions és de 105 kg. Tanca l’avís i toca el <strong>3</strong> vermell de sota de <strong>112.5 kg</strong>. Veuràs el nou rècord i el temporitzador de descans.']
 };
 const url=new URL(location.href);
 // Only pass known channel names. Keep the existing campaign for each Play button.
 const channels=new Map([
  ['instagram','organic_social'],
  ['linkedin','organic_social'],
  ['youtube','organic_video']
 ]);
 const sources=url.searchParams.getAll('utm_source');
 const source=sources.length===1?sources[0].toLowerCase():'';
 if(channels.has(source)){
  for(const a of document.links){
   const dest=new URL(a.href);
   if(dest.origin===url.origin && /\/(index|sample)\.html$/.test(dest.pathname)){
    dest.searchParams.set('utm_source',source);
   }else if(dest.origin==='https://play.google.com' && dest.pathname==='/store/apps/details'
    && dest.searchParams.get('id')==='com.kelani.sbdtracker'){
    const ref=new URLSearchParams(dest.searchParams.get('referrer'));
    ref.set('utm_source',source);
    ref.set('utm_medium',channels.get(source));
    dest.searchParams.set('referrer',ref.toString());
   }else continue;
   a.href=dest.href;
  }
 }
 const valid=l=>Object.hasOwn(texts,l);
 let lang=url.searchParams.get('lang');
 if(!valid(lang))lang=navigator.languages.map(l=>l.split('-')[0]).find(valid)||'en';
 function select(l){
  lang=l;
  document.documentElement.lang=l;
  url.searchParams.set('lang',l);
  history.replaceState(null,'',url);
  for(const a of document.querySelectorAll('a[href*=".html"]')){
   const dest=new URL(a.href);dest.searchParams.set('lang',l);a.href=dest;
  }
 }
 select(lang);
 const demo=$('iframe');
 if(!demo){
  const picker=$('#language');
  picker.value=lang;
  picker.setAttribute('aria-label',texts[lang][0]);
  picker.onchange=()=>{select(picker.value);location.reload()};
  if(lang==='en')return;
  const nl=lang==='nl';
  const put=(s,n,c)=>$(s).innerHTML=nl?n:c;
  document.title=nl?'Download Kelani':'Descarrega Kelani';
  put('h1','Word sterker. <span>Training na training.</span>','Guanya força. <span>Entrenament rere entrenament.</span>');
  put('.lead','Kelani past je squat-, bench press- en deadlifttraining aan je prestaties aan. Registreer een set squats in de demo en bekijk je nieuwe record en de rusttimer. Train offline zonder account.','Kelani adapta els entrenaments d’esquat, pressió sobre banc i pes mort al teu rendiment. Registra una sèrie d’esquats a la demo i veuràs el teu nou rècord i el temporitzador de descans. Entrena sense connexió i sense compte.');
  $('#android small').textContent=texts[lang][2];
  $('.try').textContent=texts[lang][1];
  $('.preview').setAttribute('aria-label',nl?'Kelani voor Android':'Kelani per a Android');
  $('.switch').setAttribute('aria-label',nl?'Schermafbeeldingen':'Captures de pantalla');
  const shots=[...document.querySelectorAll('.switch a')];
  shots.forEach((a,i)=>{
   a.href=a.href.replace('.png','-'+lang+'.png');
   a.textContent=(nl?['Dashboard','Workout','Programma']:['Tauler','Entrenament','Programa'])[i];
  });
  $('.shot').href=$('.shot img').src=shots[0].href;
  $('.shot img').alt=shots[0].textContent;
  $('.preview small').textContent=$('.preview').getAttribute('aria-label');
  put('footer p','Train je thuis met weinig schijven? Stel per lift een maximumgewicht in. Kelani past je sets aan het beschikbare gewicht aan.','Entrenes a casa amb pocs discos? Fixa un pes màxim per a cada aixecament i Kelani adaptarà les sèries al pes disponible.');
  const link=$('footer p a').outerHTML;
  put('footer p+p','Koop Kelani één keer via '+link+'. Zo steun je de ontwikkeling en krijg je updates via de winkel. Geen abonnement.','Compra Kelani una sola vegada a '+link+'. Així dones suport al desenvolupament i reps les actualitzacions a través de la botiga. Sense subscripció.');
  $('.footrow').setAttribute('aria-label',nl?'Project':'Projecte');
  put('.footrow a','Kelani op GitHub','Kelani a GitHub');
  put('.footrow a+a','Steun Kelani','Dona suport a Kelani');
  return;
 }
 const offer=$('.offer'), play=$('.offer a:last-child');
 const quickPlay=play.cloneNode(false);
 quickPlay.className='quick-play';
 quickPlay.textContent='Google Play';
 $('.sample-heading').append(quickPlay);
 function alignWeight(){
  const target=$('.lead+p strong:last-child');
  if(!target || offer.classList.contains('won'))return;
  const weight=demo.contentDocument?.querySelector('#rep-demo')?.textContent.match(/112[.,]5\s*kg/);
  if(weight && target.textContent!==weight[0])target.textContent=weight[0];
 }
 const success={
  nl:['Nieuw <span>squatrecord</span>','Je hebt een record gehaald in de voorbeeldtraining.','Wil je je eigen records bijhouden? Kelani plant je volgende sets op basis van je prestaties. Je kunt offline trainen zonder account.'],
  en:['New <span>squat record</span>','You set a record in the sample workout.','Want to track your own records? Kelani plans your next sets based on your performance. Train offline without an account.'],
  ca:['Nou <span>rècord d’esquat</span>','Has batut un rècord a l’entrenament de mostra.','Vols seguir els teus propis rècords? Kelani planifica les pròximes sèries segons el teu rendiment. Entrena sense connexió i sense compte.']
 };
 function translate(){
  const t=texts[lang];
  document.title=t[1]+' · Kelani';
  $('.offer small').textContent=t[2];$('.try').textContent=t[3];
  demo.title=t[5];$('.intro > small').textContent=t[6];
  const copy=offer.classList.contains('won')?success[lang]:t.slice(7);
  $('h1').innerHTML=copy[0];$('.lead').textContent=copy[1];$('.lead+p').innerHTML=copy[2];
  alignWeight();
  play.textContent=offer.classList.contains('won')?t[4]:'Google Play';
 }
 translate();
 let observer;
 function connect(){
  const doc=demo.contentDocument;
  if(!doc)return;
  observer?.disconnect();
  let picker,session;
  function update(){
   const control=doc.querySelector('#root header select');
   if(control && control!==picker){
    picker=control;
    picker.addEventListener('change',()=>{
     if(!valid(picker.value))return;
     select(picker.value);translate();
     doc.documentElement.lang=lang;
     picker.setAttribute('aria-label',texts[lang][0]);
    });
    picker.value=lang;
    picker.dispatchEvent(new Event('change',{bubbles:true}));
   }
   alignWeight();
   const current=doc.querySelector('#rep-demo')?.dataset.session;
   if(current===undefined)return;
   const reset=current!==session;
   session=current;
   const record=doc.querySelector('#rep-record-heading')?.closest('[role=dialog]')?.querySelector('svg[role=img]');
   if(!record && !reset)return;
   const won=Boolean(record);
   if(offer.classList.contains('won')===won)return;
   offer.classList.toggle('won',won);
   translate();
   if(won && matchMedia('(max-width:780px)').matches)requestAnimationFrame(()=>offer.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'}));
  }
  observer=new MutationObserver(update);
  observer.observe(doc,{childList:true,subtree:true,attributes:true,attributeFilter:['data-session']});
  update();
 }
 demo.addEventListener('load',connect);
 if(demo.contentDocument?.readyState==='complete')connect();
})();
