const video=document.querySelector('.hall-film'),button=document.querySelector('#hallMotion');
if(video&&button){
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');let wanted=!reduced.matches,visible=false;
  function label(){const playing=!video.paused;button.textContent=playing?'暂停影片':'播放影片';button.setAttribute('aria-label',playing?'暂停汽车动态封面':'播放汽车动态封面');button.setAttribute('aria-pressed',String(playing))}
  function sync(){if(document.hidden||!visible||!wanted){video.pause();label();return}video.play().then(label).catch(label)}
  new IntersectionObserver(entries=>{visible=entries.some(e=>e.isIntersecting);sync()},{threshold:.05}).observe(video);
  button.onclick=()=>{wanted=video.paused;if(video.error)video.load();sync()};
  document.addEventListener('visibilitychange',sync);reduced.addEventListener('change',()=>{wanted=!reduced.matches;sync()});
  video.addEventListener('play',label);video.addEventListener('pause',label);video.addEventListener('error',()=>{button.textContent='重试播放影片';button.setAttribute('aria-label','影片加载失败，重试播放')});label();
}
