import {useEffect,useState} from 'react';
export function useWorkoutClock(interval=60000){
  const [now,setNow]=useState(()=>Date.now());
  useEffect(()=>{
    const update=()=>setNow(Date.now());
    const visible=()=>{if(document.visibilityState==='visible')update();};
    const id=window.setInterval(update,interval);
    window.addEventListener('focus',update);
    document.addEventListener('visibilitychange',visible);
    return()=>{window.clearInterval(id);window.removeEventListener('focus',update);document.removeEventListener('visibilitychange',visible);};
  },[interval]);
  return now;
}
