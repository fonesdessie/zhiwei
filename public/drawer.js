export function createDrawer(id, title) {
  const dialog = document.createElement('dialog');
  dialog.className = 'side-sheet';
  dialog.id = id;
  dialog.setAttribute('aria-labelledby', id+'-title');
  dialog.innerHTML = '<header><h2></h2><button class="sheet-close" aria-label="关闭面板">×</button></header><div class="sheet-body"></div>';
  const heading=dialog.querySelector('h2');
  heading.id=id+'-title'; heading.textContent=title;
  document.body.append(dialog);
  let opener;
  dialog.querySelector('.sheet-close').onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>opener?.focus());
  dialog.addEventListener('click',e=>{
    if(e.target!==dialog)return;
    const rect=dialog.getBoundingClientRect();
    if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)dialog.close();
  });
  return { dialog, body:dialog.querySelector('.sheet-body'), open(button){opener=button;dialog.showModal();dialog.querySelector('.sheet-close').focus();} };
}
