const video=document.querySelector('video');
const motion=document.querySelector('#motion');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let wantsPlayback=!reduced.matches;


function updateControl(){
  const playing=!video.paused;
  const label=playing?'暂停影片':'播放影片';
  motion.classList.toggle('playing',playing);
  motion.setAttribute('aria-label',label);
  motion.title=label;
}
function sync(){
  if(document.hidden||!wantsPlayback)video.pause();
  else video.play().catch(updateControl);
  updateControl();
}
motion.onclick=()=>{wantsPlayback=video.paused;sync()};
reduced.addEventListener('change',()=>{wantsPlayback=!reduced.matches;sync()});
document.addEventListener('visibilitychange',sync);
video.addEventListener('play',updateControl);
video.addEventListener('pause',updateControl);
video.addEventListener('error',()=>{motion.hidden=true});
sync();
