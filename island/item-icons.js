import {plate} from './kit-study.js';
export function itemIcon(id){
 const art=plate(id);
 if(art)return art;
 const paths={
 truck:'<path d="M6 40h29V28h15l9 18v22H6z" fill="#93a27c"/><path d="M39 33h8l6 13H39zM10 43h21v10H10z" fill="#344e40"/><path d="M4 61h56v7H4z" fill="#c3b889"/><path d="M12 63h11v13H12zM43 63h11v13H43z" fill="#273d31"/><path d="M44 53h10v4H44z" fill="#dfc891"/>',
 pack:'<path d="M24 13h16l4 11h10v53H10V24h10z" fill="#8c9b78"/><path d="M25 14h14v10H25zM14 43h36v27H14z" fill="#3c5746"/><path d="M10 29h44v8H10zM17 49h30v4H17z" fill="#c5b58a"/><path d="M18 30v14m28-14v14" stroke="#384e3c" stroke-width="5"/>',
 'keeper-fuse':'<path d="M13 34h38v20H13z" fill="#c5b58a"/><path d="M8 31h11v26H8zM45 31h11v26H45z" fill="#8da28b"/><path d="M19 42h26v4H19z" fill="#65765c"/><path d="M22 35h19v3H22z" fill="#e0d4a7"/>',
 beer:'<path fill="#633928" d="M25 10h14v15q10 9 10 15v37q-17 8-34 0V40q0-6 10-15z"/><path fill="#a95b32" d="M27 15h8v14q9 7 9 13H18q0-5 9-14z"/><path fill="#ffc171" d="M23 8h18v6H23zM15 43h34v24H15z"/><path fill="#294559" d="M32 44l10 11-10 11-10-11z"/><path stroke="#ffdb99" stroke-width="2" d="M27 54h10m-9 4h8m-14-8h20M20 71v4m0-36 8-11V17"/>',
 bandage:'<g transform="rotate(-22 32 44)"><rect fill="#97acb0" x="9" y="25" width="46" height="38" rx="9"/><rect fill="#ede9d6" x="9" y="25" width="37" height="34" rx="5"/><ellipse cx="47" cy="44" rx="9" ry="18" fill="#c2cec5"/><ellipse cx="48" cy="44" rx="4" ry="9" fill="#38505d"/><path stroke="#9baeb4" d="M13 31h26M10 54h28M16 25v34M36 25v34"/><path stroke="#d5543a" stroke-width="5" d="M26 34v16m-8-8h16"/></g>',
 dressing:'<path fill="#617d88" d="M8 26l9-8h33l7 8v44l-7 5H12L8 70z"/><path fill="#eff1e8" d="M8 26h43v45H8z"/><path fill="#c6d5d8" d="M8 26l9-8h33l1 8zM8 61h43v10H8z"/><path fill="#ea654a" d="M25 31h9v9h9v9h-9v9h-9v-9h-9v-9h9z"/><path stroke="#526772" stroke-width="2" d="M13 66h15m9 0h9M22 22h15"/>',
 cloth:'<g transform="rotate(-18 32 44)"><path fill="#42657c" d="M8 27h48v39H8z"/><path fill="#88a5b7" d="M7 22h47v36H7z"/><path fill="#d8e2db" d="M7 29h47v4H7zm0 7h47v2H7z"/><path stroke="#274759" stroke-width="2" d="M10 56h41m-39 6h40"/><path fill="#b88357" d="M24 22h10v44H24z"/><path fill="#ffe1a1" d="M22 42h14v10H22z"/><path fill="#654d40" d="M25 45h8v4h-8z"/></g>',
 antiseptic:'<path fill="#4c8493" d="M22 17h20v10l9 10v39H13V37l9-10z"/><path fill="#88c4ca" d="M22 23h16v7l8 8v33H14V37l8-10z"/><path fill="#dce5df" d="M14 42h33v23H14zM21 10h22v10H21z"/><path stroke="#f5ffff" stroke-width="3" d="M18 36l7-7v-5m-7 43v4"/><path fill="#276682" d="M30 45q-13 17 0 17t0-17"/><path stroke="#7e98a4" stroke-width="2" d="M25 12v6m5-6v6m5-6v6m5-6v6"/>',
 scrap:'<g transform="rotate(-19 32 44)"><path fill="#758fa3" d="M9 40h44v14H9zM13 57h39v12H13z"/><path fill="#d4dfdf" d="M9 40h44v4H9zm4 17h39v3H13z"/><path stroke="#3a5563" stroke-width="5" d="M14 49h4m22 0h8M18 64h6m15 0h6"/><path fill="#d9a268" fill-rule="evenodd" d="M18 15h16l8 14-8 14H18l-8-14zm8 7a7 7 0 1 0 .1 0"/></g>',
 ammo:'<path fill="#344554" d="M7 32h50v39H7zM21 33V20h22v13h-5v-8H26v8z"/><path fill="#86a29c" d="M5 30h54v11H5zM8 45h48v20H8z"/><path fill="#cad7cd" d="M5 30h54v3H5zM10 46h44v2H10z"/><path stroke="#273e43" stroke-width="6" d="M16 31v38m32-38v38"/><path fill="#ffac56" d="M11 39h10v8H11zm32 0h10v8H43zM22 49h20v12H22z"/><path stroke="#2d423e" stroke-width="3" d="M27 52v6m5-6v6m5-6v6"/>',
 'weapon-ossuary':'<path d="m9 40 43-9 3 8-17 5-4 7-8-1-3 22-11-3 2-20-9 1z" fill="#9ca994"/><path d="m12 50 12 1-3 18-9-2z" fill="#8f6c49"/><circle cx="28" cy="42" r="9" fill="#657c70"/>',
 'weapon-bat':'<path d="m10 70 30-48q8-10 14-4t1 13L22 77z" fill="#9a7b55"/><path d="m12 66 10 6m-7-11 11 6m-8-11 11 6" stroke="#c5bda0" stroke-width="3"/>',
 'weapon-sword':'<path d="m25 56 19-41 10-9-1 14-22 40z" fill="#b9c2aa"/><path d="m29 54 19-37 4-4-23 45z" fill="#768b7a"/><path d="m17 54 22 10 3-5-22-10z" fill="#bf9d63"/><path d="m22 59 8 4-9 20-8-4z" fill="#785b43"/><path d="m11 78 11 4-3 5-10-4z" fill="#a89669"/>',
 'weapon-hammer':'<path d="m18 69 23-43 7 3-24 45-9 7-5-4z" fill="#9a7650"/><path d="m25 20 14-9 21 14-7 14-15-3-4-8-10-1z" fill="#8d9a89"/><path d="m41 16 16 10-5 8-15-9z" fill="#bac2a8"/><path d="m15 63 9 5-4 8-9-5z" fill="#c1b48d"/>',
 'weapon-pipe':'<path d="m14 76 25-45-3-10 9-14 9 6-7 11 3 10-27 47z" fill="#84988a"/><path d="m20 71 24-42-4-8 6-9" stroke="#b6bea4" stroke-width="3" fill="none"/><path d="m10 73 14 8-4 7-14-8zM33 34l14 8 4-7-14-8z" fill="#9d7759"/>',
 'weapon-chainsaw':'<path d="m29 43 18-26 8 2-1 8-19 25z" fill="#a6b7a1" stroke="#536c5e" stroke-width="3"/><path d="m11 46 15-9 17 16-13 17-20-5z" fill="#a36c50"/><path d="m12 42-6 10 4 13m8-13 16 7m-19-2 14 8" fill="none" stroke="#3b5348" stroke-width="4"/>',
 'weapon-reliquary':'<path d="m9 60 33-39 14 13-33 40z" fill="#7d9483"/><path d="m10 55 15 14m13-41 13 12" stroke="#c3ba8d" stroke-width="7"/><path d="m20 71-7 9-7-6 8-10" fill="#8f714c"/>',
 'weapon-arc':'<path d="m22 60 21-29 5 4-21 30zM38 33l5-16 5 3-3 17M45 39l13-12 3 4-12 13" fill="#92a89a"/><path d="m28 38 12 8-10 16-12-8z" fill="#c5bd95"/><path d="m20 62 10 5-6 15-9-4z" fill="#7f6248"/>',
 'weapon-breach':'<path d="m19 51 26-34 5 3-25 35m1 2 25-34 5 3-25 35" stroke="#aab5a0" stroke-width="5"/><path d="m12 50 21 11-11 10-9-8-6 13-8-5z" fill="#947552"/>',
 'weapon-carrion':'<path d="m10 50 37-27 6 8-22 17-2 9-13 2-2 17-8-3 3-17-7 2z" fill="#91a394"/><path d="m27 51 9 3-1 20-9-4z" fill="#b1a16c"/>',
 'weapon-mourning':'<path d="m10 58 42-38 3 4-38 38 4 7-11 12-9-7z" fill="#9aa997"/><path d="m25 42 13-13 6 6-14 13z" fill="#3e584c"/><path d="m8 60 12 9-10 11-9-7z" fill="#9b7954"/>',
 'weapon-carbine':'<path d="m10 60 36-38 7 6-25 26 2 9-10 4-7 14-11-7z" fill="#92a695"/><path d="m12 56 10 9-9 15-10-6m19-29 15-15 5 4-14 16" fill="#9d7c54"/>',
 weapon:'<path d="m7 41 40-10 4 7 10-2 2 6-14 6-16 3-3 24-9-2 1-20-12 2z" fill="#98a89b"/><path d="m7 49 16-3-2 12-14 4z" fill="#9d7c54"/>',
 };
 return `<svg viewBox="0 0 64 88" aria-hidden="true" focusable="false">${paths[id]||paths[id.startsWith('ammo-')?'ammo':'weapon']}</svg>`;
}
