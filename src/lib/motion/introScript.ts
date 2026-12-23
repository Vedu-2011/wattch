/**
 * Inline <head> script for the home page (plain module, so the server layout can import the string): on screens
 * 768 px+ with motion allowed it adds `mw` ("motion wait") to <html>, so CSS holds the hero pieces until the load
 * timeline shows them. A 2.6 s safety timer removes it, so a JS failure never leaves an empty hero. Phones skip the
 * intro and paint the final state at once (fastest way to the box).
 */
export const INTRO_WAIT_SCRIPT =
  "try{var d=document.documentElement,p=location.pathname.replace(/\\/$/,'');if((p===''||p==='/es')&&matchMedia('(min-width:768px)').matches&&!matchMedia('(prefers-reduced-motion: reduce)').matches){d.classList.add('mw');setTimeout(function(){d.classList.remove('mw')},2600)}}catch(e){}";
