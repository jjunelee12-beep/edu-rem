import {categories} from '../config.js';
export function category(date){const cycle=[0,1,0,2,1,0,3,1,0,2];return categories[cycle[Math.floor(Date.parse(date)/86400000)%cycle.length]];}
