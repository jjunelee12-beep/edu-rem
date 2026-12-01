export const palettes=[['#102c43','#ffffff','#a4e4d4'],['#e7f1ed','#174a40','#207b65'],['#edf1fa','#263f68','#4569a5'],['#fff5e6','#68461d','#a26320'],['#f4f2f9','#45335e','#7954a0'],['#f2f5f9','#17354b','#377b99']];
export const layouts=['editorial','center','panel','split','outline'];
export const designs=layouts.flatMap(layout=>palettes.map((palette,i)=>({layout,palette,id:`${layout}-${i}`})));
