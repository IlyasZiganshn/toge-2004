// Regional context lifecycle only. Native Three retains ownership of WebGL.
// clock/timers injected for deterministic lifecycle tests.
export function makeRegionalRecovery({active,freeze,prepare,warm,proof,show,hide,ready,usable=()=>true,clock=()=>performance.now(),schedule=(fn,ms)=>setTimeout(fn,ms),cancel=id=>clearTimeout(id),lostTimeout=45000,warmTimeout=60000,maxLosses=3}){
 let phase='idle',epoch=0,losses=0,started=0,timer=null,record=null,warmed=0,lastProof=null,error=null;
 const stopTimer=()=>{if(timer!==null){cancel(timer);timer=null}};
 function publish(){show({phase,epoch,losses,record,warmed,lastProof,error})}
 function failed(reason){if(phase==='idle')return;stopTimer();phase='failed';error=reason;publish()}
 function deadline(ms){stopTimer();started=clock();const token=epoch;timer=schedule(()=>{if(epoch===token&&phase!=='idle'&&phase!=='failed')failed('Восстановление графики заняло слишком много времени.')},ms)}
 function onLost(event){
  if(!active())return false;
  // Prevent default only to request native browser recovery. Do not cancel
  // propagation; Three's own loss/restore listeners remain installed.
  event?.preventDefault?.();if(phase==='lost'||phase==='failed')return true;const first=phase==='idle';epoch++;losses=first?1:losses+1;
  if(first)record=freeze();else{const again=freeze(true);record={...record,saved:!!(record?.saved||again?.saved)}}
  phase='lost';warmed=0;lastProof=null;error=null;
  if(losses>maxLosses){failed('Графический контекст теряется повторно. Лучше перезагрузить вкладку.');return true}
  deadline(lostTimeout);publish();return true
 }
 function onRestored(){
  if(!active()||phase==='idle'||phase==='failed')return false;
  // Three registered its ordinary handler before region attached this one.
  phase='preparing';warmed=0;lastProof=null;deadline(warmTimeout);publish();return true
 }
 function tick(now=clock()){
  if(phase==='idle')return false;
  if(phase==='lost'||phase==='failed')return true;
  const token=epoch;
  if(clock()-started>warmTimeout){failed('Не удалось подтвердить готовность нового графического кадра.');return true}
  try{
   if(!usable()){onLost();return true}
   if(phase==='preparing'){if(!prepare())return true;if(token!==epoch)return true;phase='warming';publish()}
   if(phase==='warming'){
    // No physics or user controls. First frame regenerates solar shadow;
    // subsequent frame refreshes real right mirror with the valid shadow.
    warm(now);if(token!==epoch||phase!=='warming')return true;if(!usable()){onLost();return true}
    warmed++;lastProof=proof();
    if(warmed>=2&&lastProof?.ok){stopTimer();phase='idle';ready({record,losses,warmed,lastProof});hide();return true}
    if(warmed===2||warmed%4===0)publish()
   }
  }catch(err){if(token===epoch&&!usable()){onLost();return true}if(token===epoch)failed('Графику не удалось восстановить: '+String(err?.message??err).slice(0,160))}
  return true
 }
 return {onLost,onRestored,tick,fail:failed,get blocking(){return phase!=='idle'},snapshot:()=>({phase,epoch,losses,warmed,lastProof,error,record:record&&{wasPaused:record.wasPaused,saved:record.saved}})};
}
export function makeRecoveryOverlay(document,reload){
 const root=document.createElement('div');root.id='harunaRecovery';root.hidden=true;root.setAttribute('role','alertdialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-labelledby','harunaRecoveryTitle');
 // Inline display:none survives generic site CSS for the hidden attribute.
 root.style.cssText='display:none;position:fixed;inset:0;z-index:2147483646;background:#101916;color:#f3f0e5;align-items:center;justify-content:center;padding:24px;box-sizing:border-box;font:16px/1.55 system-ui,sans-serif;';
 const panel=document.createElement('div');panel.style.cssText='max-width:440px;width:100%;';root.append(panel);
 const title=document.createElement('h2');title.id='harunaRecoveryTitle';title.style.cssText='font-size:22px;margin:0 0 12px';panel.append(title);
 const detail=document.createElement('p');detail.setAttribute('aria-live','polite');panel.append(detail);
 const saved=document.createElement('p');saved.style.cssText='font-size:14px;color:#cad9d1';panel.append(saved);
 const reloadButton=document.createElement('button');reloadButton.type='button';reloadButton.textContent='Перезагрузить вкладку';reloadButton.style.cssText='margin-top:12px;padding:9px 16px;border-radius:4px;font:inherit;';reloadButton.onclick=reload;panel.append(reloadButton);
 document.body.append(root);
 function show(state){root.hidden=false;root.style.display='flex';
  title.textContent=state.phase==='failed'?'Графику не удалось восстановить':'Восстанавливаем графику';
  detail.textContent=state.phase==='lost'?'Графический контекст потерян. Симуляция приостановлена, автомобиль остаётся в текущем состоянии. Ждём восстановления браузером.':state.phase==='failed'?state.error:'Графический контекст вернулся. Проверяем текущий кадр, освещение и зеркало. Движение остаётся на паузе.';
  saved.textContent=state.record?.saved?'Положение и топливо сохранены.':'Положение и топливо удерживаются в памяти вкладки. Сохранение на диск не подтверждено; перезагрузка может потерять текущую точку.';
  reloadButton.hidden=state.phase!=='failed';
  if(state.phase==='failed')reloadButton.focus();
 }
 return {show,hide:()=>{root.hidden=true;root.style.display='none'}};
}
