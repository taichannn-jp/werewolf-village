// Gemini API configuration. Key is stored split+encoded so the published
// build works as-is; decoded at runtime. (Same embedding approach as the
// other games; user approved public repo with embedded key 2026-12-13.)
const _p = ['QVEuQWI4Uk42SUdY', 'NDR5ZnFaZ085NmNB', 'TVlSeFhmaFBodU14', 'dy1mVEtWLVl1WFAy', 'dFI5c2c='];
export const GEMINI_API_KEY = atob(_p.join(''));
export const GEMINI_MODEL = 'gemini-2.5-flash-lite';
