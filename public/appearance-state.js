export const palettes = [
  ['titanium','钛银','#494e4d'], ['aurora','极光紫','#6534ff'], ['sea','浅海青','#007c86'], ['sunset','日落橙','#c65127'],
  ['forest','森野绿','#297448'], ['dusk','暮蓝','#3554a7'], ['sakura','樱粉','#cb749b'],
  ['graphite','石墨灰','#535c69'], ['amber','琥珀金','#c08a24']
];
export const appearanceKey = 'zhiwei-appearance-v2';
export const defaults = {mode:'system', themeId:'titanium', customColor:palettes[0][2]};
export function normalize(value = {}) {
  return {
    mode:['light','dark','system'].includes(value?.mode) ? value.mode : defaults.mode,
    themeId:palettes.some(([id])=>id===value?.themeId) || value?.themeId==='custom' ? value.themeId : defaults.themeId,
    customColor:/^#[a-f\d]{6}$/i.test(value?.customColor) ? value.customColor : defaults.customColor
  };
}
export function loadAppearance(storage) {
  try {
    const raw = storage.getItem(appearanceKey);
    if(raw!==null)return normalize(JSON.parse(raw));
    const previous=storage.getItem('zhiwei-appearance-v1');
    if(previous!==null)return normalize({...JSON.parse(previous),themeId:'titanium'});
    return normalize({themeId:storage.getItem('zhiwei-palette')});
  } catch {return {...defaults}}
}
export function foreground(hex) {
  const channels = hex.slice(1).match(/../g).map(s=>parseInt(s,16)/255)
    .map(x=>x<=0.04045 ? x/12.92 : ((x+0.055)/1.055)**2.4);
  const luminance = channels[0]*0.2126 + channels[1]*0.7152 + channels[2]*0.0722;
  return (luminance+0.05)/0.05 >= 1.05/(luminance+0.05) ? '#000000' : '#ffffff';
}
