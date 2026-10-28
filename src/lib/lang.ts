// The AI class's languages: English, Hindi (Devanagari) and Hinglish (Roman script, maths words in English).
export type Lang = 'en' | 'hi' | 'hinglish';
export const isLang = (x: unknown): x is Lang => x === 'en' || x === 'hi' || x === 'hinglish';
/** A line in Hindi script (Devanagari): spoken and recorded in a Hindi voice. */
export const isHindi = (text: string) => /[\u0900-\u097F]/.test(text);
