// Each layout/palette is usable without a logo, page number or promotional footer.
export const palettes=[['#f9fafb','#132c46','#146c82'],['#f5f9f7','#183b35','#277a65'],['#f5f7fc','#243b64','#416aa0'],['#fdf8f0','#4e3a24','#a26320'],['#f8f6fb','#3b3155','#7652a0'],['#f1f7fa','#133c51','#207495']];
export const layouts=['editorial','steps','compare','checklist','insight'];
export const designs=layouts.flatMap(layout=>palettes.map((palette,i)=>({layout,palette,id:`${layout}-${i}`})));
