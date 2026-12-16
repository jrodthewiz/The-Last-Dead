// The hybrid is the default. Only preview URLs enable comparison shortcuts.
const variants = ['GH','G','H','I'];
const initialKit = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('kit');
if (variants.includes(initialKit)) {
  const root = document.documentElement;
  root.dataset.kit = initialKit;
  window.addEventListener('keydown', e => {
    if (!e.altKey || e.ctrlKey || e.metaKey || e.code !== 'KeyK' || e.repeat) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const url = new URL(location.href);
    root.dataset.kit = variants[(variants.indexOf(root.dataset.kit)+1)%variants.length];
    url.searchParams.set('kit', root.dataset.kit);
    history.replaceState(history.state, '', url);
  }, true);
}
// Original pack illustrations. Use filled silhouettes in the kit, inked plates
// in the manifest and light-line diagrams on the survey display.
const plates = {
  dressing: `
    <g transform="rotate(-8 60 60)">
      <path class="shade" d="M24 17h70l6 8v76l-7 6H25l-5-8V24Z"/>
      <path class="base" d="M19 14h76v10l-3 5v58l3 6v10H19V93l3-6V29l-3-5Z"/>
      <path class="fold" d="M19 24h76M19 93h76M25 20h64M25 97h64M28 32v51M86 32v51"/>
      <path class="tone" d="M50 36h14v14h14v14H64v14H50V64H36V50h14Z"/>
      <path class="line" d="M38 84h21m5 0h11M27 30h12m36 0h12"/>
      <path class="shine" d="M25 25h46L25 47Z"/>
    </g>`,
  bandage: `
    <path class="base" d="M16 68Q5 87 23 95l44 16 21-12-42-22Z"/>
    <path class="fold" d="M20 84l49 21m-42-25 49 21"/>
    <g transform="rotate(-24 61 54)">
      <path class="base" d="M33 21h53v67H33C8 88 8 21 33 21Z"/>
      <path class="fold" d="M24 28h56M19 36h58M16 73h67M22 81h61"/>
      <path class="tone" d="M37 21h17v67H37Z"/>
      <path class="light" d="M42 47h6v5h5v6h-5v5h-6v-5h-5v-6h5Z"/>
      <ellipse class="base" cx="84" cy="54.5" rx="20" ry="33.5"/>
      <ellipse class="line" cx="84" cy="54.5" rx="15" ry="27"/>
      <ellipse class="shade" cx="84" cy="54.5" rx="8" ry="17"/>
    </g>`,
  beer: `
    <path class="amber" d="M49 13h22v23c0 10 15 12 15 27v41q-1 9-26 9t-26-9V63c0-15 15-17 15-27Z"/>
    <path class="gold" d="M47 8h26v8H47Zm2 14h22v10H49Z"/>
    <path class="line" d="M52 8v7m5-7v7m6-7v7m5-7v7"/>
    <path class="base" d="M34 60q26 6 52 0v35q-26 6-52 0Z"/>
    <path class="dark" d="M38 77 60 62l22 15-22 19Z"/>
    <path class="gold" d="m52 86 4-11h8l4 11Zm2-12 6-6 6 6Z"/>
    <path class="shine" d="M53 34h4q0 13-9 22h-6q10-9 11-22Zm-15 65h6v7h-6Z"/>`,
  cloth: `
    <g transform="rotate(-13 60 60)">
      <path class="shade" d="M15 40h76l14 9v46l-15 5H21l-7-9Z"/>
      <path class="blue" d="M16 30h80l8 16-4 32 4 11-83 3-8-10 4-9-5-9Z"/>
      <path class="line" d="M17 72h82M18 78h83M28 83h62M17 61l79-4M28 36h58"/>
      <path class="light" d="M18 44h81v4H18Zm0 8h80v2H18Z"/>
      <path class="gold" d="M48 26h19v69H48Z"/>
      <path class="shade" d="M45 53h25v19H45Z"/>
      <path class="gold" d="M49 57h17v11H49Z"/>
      <path class="line" d="M58 58v6m-4 14h6m-6 6h6"/>
      <path class="fold" d="M20 90v7m6-7v8m6-7v6m6-6v6m36-6v6m6-6v6m6-6v6m6-6v6"/>
    </g>`,
  antiseptic: `
    <path class="glass" d="M43 24h34v12l18 13v52l-6 8H31l-6-8V49l18-13Z"/>
    <path class="light" d="M39 11h42v15H39Z"/>
    <path class="line" d="M45 13v10m6-10v10m6-10v10m6-10v10m6-10v10m6-10v10M30 50h60m-59 51h58"/>
    <path class="base" d="M35 55h50v40H35Z"/>
    <path class="blue" d="M60 60c-2 8-12 14-12 20a12 12 0 0 0 24 0c0-6-10-12-12-20Z"/>
    <path class="shine" d="M53 80q1 6 7 6v-3q-4 0-4-5ZM30 52h3v43h-3Z"/>`,
  scrap: `
    <g transform="rotate(16 60 60)">
      <path class="metal" fill-rule="evenodd" d="m19 22 27-7 20 20-7 27-27 7-20-20Zm11 13-3 12 9 9 12-3 3-12-9-9Z"/>
      <path class="line" d="m20 23 9 10m18-16-4 13m21 6-11 5M34 66l3-9M14 48l12-2"/>
    </g>
    <g transform="rotate(-27 60 65)">
      <path class="gold" d="M17 57h77v17H17Z"/>
      <path class="metal" d="M89 50h14v30H89Z"/>
      <path class="line" d="m26 58 6 15m4-15 6 15m4-15 6 15m4-15 6 15m4-15 6 15"/>
      <path class="metal" d="M26 83h71v13H26Z"/>
      <path class="shade" d="M17 78h12v23H17Z"/>
      <path class="line" d="m60 84 5 11m4-11 5 11m4-11 5 11m4-11 5 11"/>
    </g>`
};

export function plate(id) {
  if (!plates[id]) return '';
  return `<svg class="plate" viewBox="0 0 120 120" aria-hidden="true" focusable="false">${plates[id]}</svg>`;
}
