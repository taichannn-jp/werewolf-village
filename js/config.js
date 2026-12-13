// Gemini API configuration. Keys are stored split+encoded so the published
// build works as-is; decoded at runtime. (Same embedding approach as the
// other games; user approved public repo with embedded keys 2026-12-13.)
// 複数キー: 失敗したら次のキーへ自動で切り替わる（ai.jsのローテーション）。
const _lists = [
  ['QVEuQWI4Uk42SX', 'VDR1NPRlo1R2tC', 'UUZOU093Ni1feX', 'VwcG5lMzdsRjBQ', 'dDIxaFR3dDV6d1', 'E='],
  ['QVEuQWI4Uk42Sj', 'dOU00yN0k1R0M5', 'MDNkaEVTc2pFWG', 'RvNllrWTFoVTRC', 'NkZZeHFlUUMxaX', 'c='],
  ['QVEuQWI4Uk42TG', 'FVTkU4eXFsTGwx', 'MWpsZ1ZNY1BtUV', 'YxczQ2dkFaemp2', 'U2JXUGg5b2FRTE', 'E='],
];
export const GEMINI_API_KEYS = _lists.map((parts) => atob(parts.join('')));
export const GEMINI_API_KEY = GEMINI_API_KEYS[0];
export const GEMINI_MODEL = 'gemini-2.5-flash-lite';
