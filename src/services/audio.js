/**
 * Play the original NEON ambience as a looping background soundtrack.
 * Browsers may block audible autoplay; the first ordinary user gesture retries it.
 */
export function setupAudio({ audio, toggleButton, status }) {
  if (!audio || !toggleButton) return () => {};
  audio.volume=0.18; audio.loop=true; audio.preload='auto'; audio.src='/neonsystem.mp3';
  let userPaused=false, destroyed=false;
  const setUi=(playing,message)=>{
    toggleButton.textContent=playing?'Pause music':'Play ambience';
    toggleButton.setAttribute('aria-pressed',String(playing));
    toggleButton.setAttribute('aria-label',playing?'Pause NEON soundtrack':'Play NEON soundtrack');
    toggleButton.title=playing?'Pause background soundtrack':'Play background soundtrack';
    if(status&&message)status.textContent=message;
  };
  const detachGestureRetry=()=>{
    document.removeEventListener('pointerdown',onFirstGesture);
    document.removeEventListener('keydown',onFirstGesture);
  };
  const startPlayback=async()=>{
    if(destroyed||userPaused)return false;
    try{await audio.play();setUi(true,'NEON soundtrack is playing.');return true;}
    catch{setUi(false,'Your browser blocked automatic playback. Click Play ambience or interact with the page to start it.');return false;}
  };
  function onFirstGesture(event){
    if(destroyed||userPaused||!audio.paused)return;
    if(event.target instanceof Element&&event.target.closest('#audioToggle'))return;
    detachGestureRetry();void startPlayback();
  }
  const onToggle=async()=>{
    if(!audio.paused){userPaused=true;detachGestureRetry();audio.pause();setUi(false,'Soundtrack paused.');return;}
    userPaused=false;await startPlayback();
  };
  const onPlay=()=>setUi(true,'NEON soundtrack is playing.');
  const onPause=()=>{if(!destroyed&&!userPaused)setUi(false,'Soundtrack is paused.');};
  const onError=()=>setUi(false,'The NEON soundtrack could not be loaded.');
  toggleButton.addEventListener('click',onToggle);
  audio.addEventListener('play',onPlay);audio.addEventListener('pause',onPause);audio.addEventListener('error',onError);
  document.addEventListener('pointerdown',onFirstGesture,{passive:true});document.addEventListener('keydown',onFirstGesture);
  void startPlayback();
  return()=>{
    destroyed=true;detachGestureRetry();toggleButton.removeEventListener('click',onToggle);
    audio.removeEventListener('play',onPlay);audio.removeEventListener('pause',onPause);audio.removeEventListener('error',onError);
    audio.pause();audio.removeAttribute('src');audio.load();
  };
}
