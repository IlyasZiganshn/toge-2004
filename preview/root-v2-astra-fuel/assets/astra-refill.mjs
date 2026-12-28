import {TANK_L} from './astra-fuel.mjs';

// A recovery action in the existing pause menu, not a station/economy system.
export function refillState(car,active,paused){
  const shown=!!active&&!!paused&&!!car&&Number.isFinite(car.fuelLitres);
  const stopped=shown&&Number.isFinite(car.v)&&Number.isFinite(car.lateral)
    &&Math.abs(car.v)<=.25&&Math.abs(car.lateral)<=.25;
  const off=stopped&&!car.engine&&car.ignition?.phase==='off';
  const full=shown&&car.fuelLitres>=TANK_L-1e-6;
  return {shown,stopped,off,full,ready:off&&!full&&typeof car.refuel==='function',
    fuelLitres:shown?car.fuelLitres:null};
}

export function refillFromMenu(car,active,paused,save){
  if(!refillState(car,active,paused).ready)return 0;
  const added=car.refuel(TANK_L);
  if(Number.isFinite(added)&&added>0){save();return added;}
  return 0;
}
const WORDS={
  ru:{fill:'Заправить бак',stop:'остановитесь',off:'выключите двигатель',full:'Бак полон',
    empty:'Нет топлива · остановитесь, ESC → Заправить бак',race:'Нет топлива · начните заезд заново',unit:'л'},
  en:{fill:'Refill tank',stop:'stop the car',off:'switch ignition off',full:'Tank full',
    empty:'Out of fuel · stop, ESC → Refill tank',race:'Out of fuel · restart the run',unit:'L'},
  ja:{fill:'満タン給油',stop:'停車してください',off:'エンジンを止めてください',full:'満タン',
    empty:'燃料切れ・停車して ESC → 給油',race:'燃料切れ・走行をやり直してください',unit:'L'}
};
export function createRefillMenu({resume,language,getCar,isRide,isPaused,onSave}){
  const button=document.createElement('button');
  button.id='astraRefill';button.type='button';button.hidden=true;
  resume.after(button);
  const words=()=>WORDS[language.value]||WORDS.ru;
  const get=()=>[getCar(),isRide(),isPaused()];
  const refresh=()=>{
    const state=refillState(...get()),w=words();
    button.hidden=!state.shown;
    if(state.shown){
      button.disabled=!state.ready;
      const amount=`${state.fuelLitres.toFixed(1)}/${TANK_L} ${w.unit}`;
      const action=state.full?w.full:w.fill;
      button.textContent=action+' · '+amount;
      button.title=state.full?w.full:!state.stopped?w.stop:!state.off?w.off:w.fill;
      button.setAttribute('aria-label',button.textContent+' · '+button.title);
    }
    return state;
  };
  button.onclick=()=>{refillFromMenu(...get(),onSave);refresh();};
  language.addEventListener('change',refresh);
  return {refresh,emptyHint:()=>isRide()?words().empty:words().race,get snapshot(){return refillState(...get());}};
}
