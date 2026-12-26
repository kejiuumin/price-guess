// 제품 그림 (직접 그린 SVG)
const g = (body, box = '0 0 120 120') => `<svg viewBox="${box}" fill="#f4f5f7" stroke="#16181d" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${body}</svg>`;
export const ART = {
  fridge: g('<rect x="34" y="6" width="52" height="104" rx="5"/><path d="M34 42h52M42 32v5M42 48v14M42 110v5M78 110v5" />'),
  tablet: g('<rect x="22" y="10" width="76" height="100" rx="8"/><rect x="29" y="17" width="62" height="86" rx="2" fill="#dfe3e9"/>'),
  phone: g('<rect x="34" y="6" width="52" height="108" rx="10"/><rect x="39" y="12" width="42" height="96" rx="6" fill="#dfe3e9"/><path d="M55 19h10"/>'),
  fold: g('<path d="M60 14 18 22v84l42-8 42 8V22z"/><path d="M60 20 24 27v71l36-7 36 7V27z" fill="#dfe3e9"/><path d="M60 14v84"/>'),
  buds: g('<path d="M22 66h76v24a18 18 0 0 1-18 18H40a18 18 0 0 1-18-18z"/><path d="M22 66a16 16 0 0 1 16-14h44a16 16 0 0 1 16 14"/><path d="M34 52V26a10 10 0 1 1 10 10v16M86 52V26a10 10 0 1 0-10 10v16"/><path d="M57 80h6"/>'),
  headphone: g('<path d="M22 72V58a38 38 0 0 1 76 0v14"/><rect x="14" y="64" width="22" height="40" rx="10"/><rect x="84" y="64" width="22" height="40" rx="10"/>'),
  watch: g('<path d="M44 34 48 8h24l4 26M44 86l4 26h24l4-26"/><rect x="34" y="32" width="52" height="56" rx="16"/><rect x="41" y="39" width="38" height="42" rx="10" fill="#dfe3e9"/><path d="M60 50v11l8 5"/>'),
  speaker: g('<rect x="8" y="38" width="104" height="46" rx="23"/><circle cx="31" cy="61" r="13" fill="#dfe3e9"/><circle cx="89" cy="61" r="13" fill="#dfe3e9"/><path d="M54 61h12"/>'),
  turntable: g('<rect x="8" y="22" width="104" height="80" rx="6"/><circle cx="50" cy="62" r="31" fill="#dfe3e9"/><circle cx="50" cy="62" r="9"/><path d="M97 34v34L80 82"/>'),
  camera: g('<path d="M12 38h24l8-14h32l8 14h24v62H12z"/><circle cx="60" cy="68" r="23" fill="#dfe3e9"/><circle cx="60" cy="68" r="11"/><path d="M92 50h6"/>'),
  drone: g('<path d="M30 40l20 16M90 40 70 56M30 86l20-14M90 86 70 72"/><rect x="44" y="50" width="32" height="28" rx="9" fill="#dfe3e9"/><ellipse cx="28" cy="38" rx="21" ry="6"/><ellipse cx="92" cy="38" rx="21" ry="6"/><ellipse cx="28" cy="88" rx="21" ry="6"/><ellipse cx="92" cy="88" rx="21" ry="6"/>'),
  cooker: g('<path d="M20 52a40 32 0 0 1 80 0v38a14 14 0 0 1-14 14H34a14 14 0 0 1-14-14z"/><path d="M20 54h80M50 20h20"/><rect x="42" y="66" width="36" height="22" rx="4" fill="#dfe3e9"/>'),
  juicer: g('<path d="M44 8h32l-4 22H48z"/><rect x="40" y="30" width="40" height="30" rx="4" fill="#dfe3e9"/><path d="M40 60h40l6 48H34z"/><path d="M80 48h18v10"/>'),
  chair: g('<rect x="38" y="8" width="44" height="48" rx="8"/><rect x="30" y="62" width="60" height="13" rx="6" fill="#dfe3e9"/><path d="M60 56v6M60 75v22M36 108l24-11 24 11M24 44v18h6M96 44v18h-6"/>'),
  camp: g('<path d="M26 16c22 8 46 8 68 0l-8 42 14 12c-26 12-54 12-80 0l14-12z"/><path d="M34 74l44 36M86 74l-44 36M34 58c18 6 34 6 52 0" fill="none"/>'),
  pen: g('<path d="M86 10l20 20-58 58-20-20z"/><path d="M28 68l20 20-32 14z" fill="#dfe3e9"/><path d="M16 102l16-16M72 24l20 20"/>'),
  perfume: g('<ellipse cx="60" cy="78" rx="42" ry="22"/><ellipse cx="60" cy="68" rx="42" ry="22" fill="#dfe3e9"/><ellipse cx="60" cy="68" rx="30" ry="13"/><path d="M60 38c-8-8 8-12 0-22M42 40c-6-6 6-9 0-16M78 40c-6-6 6-9 0-16" fill="none"/>'),
  shoe: g('<path d="M12 40c14 10 26 4 32-6l30 28c10 8 34 4 36 22H12z"/><path d="M12 84h98v8a8 8 0 0 1-8 8H20a8 8 0 0 1-8-8z" fill="#dfe3e9"/><path d="M52 50l8-7M62 59l8-7" />'),
  device: g('<path d="M44 10h32a10 10 0 0 1 10 10v16H34V20a10 10 0 0 1 10-10z" fill="#dfe3e9"/><path d="M34 36h52l-10 24v42a10 10 0 0 1-10 10H54a10 10 0 0 1-10-10V60z"/><circle cx="60" cy="72" r="5"/>'),
  bed: g('<path d="M8 62 50 40l62 14v24L70 102 8 86z"/><path d="M8 62l62 16 42-24M70 78v24" fill="none"/>'),
};
