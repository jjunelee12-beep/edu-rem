import {categories} from '../config.js';
// 20일 순환: 취득 30%, 센터 25%, 피해 예방 20%, CRM 15%, 학사관리 10%.
export function category(date){const cycle=[0,1,4,3,0,2,1,4,0,3,1,0,4,1,2,0,3,4,1,0];return categories[cycle[((Math.floor(Date.parse(date)/86400000)%cycle.length)+cycle.length)%cycle.length]];}
