// The AI class in Hindi (Devanagari) and Hinglish (Roman script, maths words kept in English): the
// Fractions lesson line by line, aligned with PLAN in lessons.ts (same parts, same steps, same
// pictures and answers, so games, breaks and checks stay in step), and the class's own lines
// (openers, praise, sorry, the doubt class). English stays in lessons.ts. Each line is recorded like
// the English ones (src/lib/class-lines.ts → the daily Gemini job); until then the device's own
// Hindi (or Indian English) voice says it.
import { CLASS_PRAISE, CLASS_VOICE, DOUBT_CLASS, DOUBT_SORRY, FRACTIONS_CLASS, OPENERS, PLAN, STILL_THINKING, THINKING, type Lesson } from './lessons';

import type { Lang } from '@/lib/lang';
export type { Lang };
export const LANGS: { id: Lang; label: string }[] = [
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिन्दी' },
  { id: 'hinglish', label: 'Hinglish' },
];

type Line = { t: string; b: string; o?: string[]; h?: string };
type Part = { title: string; goal: string; steps: Line[] };

const HI: Part[] = [
  {
    title: 'एक ही पूरे के हिस्से',
    goal: 'भिन्न किसी पूरे के बराबर हिस्से हैं, और भिन्नों की तुलना सिर्फ़ एक ही पूरे की करते हैं।',
    steps: [
      { t: 'नमस्ते! तुम्हारी भिन्न की क्लास में स्वागत है। हम तुम्हारी गणित मेला किताब का दूसरा अध्याय, हिस्सा-हिस्सा पढ़ेंगे। चलो शुरू करें!', b: 'अध्याय 2: भिन्न' },
      { t: 'जब किसी पूरे को बराबर हिस्सों में काटते हैं, तो उसका एक हिस्सा भिन्न कहलाता है। 4 बराबर हिस्सों में से एक हिस्सा, एक चौथाई है।', b: '4 बराबर हिस्सों में 1 = 1/4' },
      { t: 'नीचे की संख्या बताती है कि पूरे के कितने बराबर हिस्से हैं। ऊपर की संख्या बताती है कि उनमें से कितने हिस्से हमने लिए।', b: 'ऊपर: लिए, नीचे: कुल' },
      { t: 'तुम्हारी किताब से एक पहेली। एक लड़की कहती है कि उसकी बड़ी चॉकलेट का एक तिहाई, उसकी छोटी चॉकलेट के आधे से ज़्यादा है। क्या यह सच हो सकता है?', b: 'बड़ी का 1/3 या छोटी का 1/2?' },
      { t: 'हाँ, हो सकता है! बहुत बड़ी चॉकलेट का एक तिहाई, छोटी चॉकलेट के आधे से ज़्यादा हो सकता है। इसलिए हम भिन्नों की तुलना सिर्फ़ एक ही पूरे की करते हैं।', b: 'एक ही पूरे से तुलना' },
      { t: 'अब तुम्हारी बारी! आधे और एक तिहाई की सही तुलना के लिए क्या एक जैसा होना चाहिए?', b: 'क्विज़: क्या एक जैसा हो?', o: ['पूरे', 'ऊपर की संख्या', 'रंग'], h: 'बड़ी और छोटी चॉकलेट के बारे में सोचो। तुलना से पहले क्या एक जैसा होना चाहिए?' },
    ],
  },
  {
    title: 'ग्रिड से खेलें',
    goal: 'ग्रिड के हिस्सों में रंग भरो और उसमें एक तिहाई ढूँढो।',
    steps: [
      { t: 'अब 6 बराबर डिब्बों का एक ग्रिड। 1 डिब्बे में रंग भरो, तो तुमने ग्रिड का एक बटा छह भरा।', b: '6 में 1 डिब्बा = 1/6' },
      { t: '2 डिब्बों में रंग भरो। छह में से दो डिब्बे, तीन बराबर समूहों में से एक समूह के बराबर हैं। तो तुमने एक तिहाई भरा!', b: '2/6 = 1/3' },
      { t: '12 डिब्बों के ग्रिड में एक तिहाई यानी 4 डिब्बे, क्योंकि 12 डिब्बों से 4-4 के 3 बराबर समूह बनते हैं।', b: '4/12 = 1/3' },
      { t: 'तुम्हारी बारी! एक ग्रिड में 8 बराबर डिब्बे हैं। उसके एक चौथाई में कितने डिब्बे होंगे?', b: 'क्विज़: 8 डिब्बों का 1/4?', h: 'एक चौथाई मतलब 4 बराबर समूहों में से 1। 8 डिब्बों को 4 बराबर समूहों में बाँटो।' },
    ],
  },
  {
    title: 'तुल्य भिन्न',
    goal: 'एक ही हिस्से के अलग-अलग नाम हो सकते हैं: 1/2 = 2/4, 1/3 = 2/6 = 3/9 = 4/12।',
    steps: [
      { t: 'तीन बराबर हिस्सों में से एक में रंग भरो। फिर हर हिस्से को 2 में काटो। अब 6 में से 2 हिस्सों में रंग है।', b: '1/3 = 2/6' },
      { t: 'रंग वाला हिस्सा नहीं बदला। बस उसका नया नाम हो गया। एक तिहाई और दो बटा छह तुल्य भिन्न हैं: हिस्सा वही, नाम अलग।', b: 'तुल्य = वही हिस्सा' },
      { t: 'अपनी भिन्न किट में, दो एक-चौथाई टुकड़े एक आधे टुकड़े पर ठीक बैठ जाते हैं। तो आधा बराबर है दो बटा चार के।', b: '1/2 = 2/4' },
      { t: 'तुम्हारी बारी! किट से देखो, एक बटा आठ के कितने टुकड़े मिलकर एक चौथाई बनाते हैं?', b: 'क्विज़: 1/4 = ? आठवें', h: 'एक चौथाई टुकड़े को 2 बराबर टुकड़ों में काटो। हर टुकड़े को क्या कहेंगे?' },
      { t: 'हिस्सों को बार-बार काटो, तो और नाम मिलते हैं। एक तिहाई है दो बटा छह, तीन बटा नौ और चार बटा बारह।', b: '1/3 = 2/6 = 3/9 = 4/12' },
      { t: 'पैटर्न दिखा? ऊपर और नीचे, दोनों को एक ही संख्या से गुणा करो। एक तिहाई में ऊपर-नीचे 4 से गुणा करने पर चार बटा बारह मिलता है।', b: '(1×4)/(3×4) = 4/12' },
      { t: 'तुम्हारी बारी! कौन सी भिन्न दो बटा पाँच के बराबर है?', b: 'क्विज़: 2/5 = ?', h: 'दो बटा पाँच के ऊपर और नीचे को एक ही संख्या, 2 से गुणा करो।' },
      { t: 'बॉक्स भरो! तीन चौथाई बराबर है कितने बटा सोलह?', b: 'क्विज़: 3/4 = ?/16', h: 'नीचे का 4, 16 बन गया, यानी 4 से गुणा हुआ। ऊपर को भी 4 से गुणा करो।' },
    ],
  },
  {
    title: 'भिन्नों की तुलना',
    goal: 'नीचे एक जैसा: बड़ा ऊपर, बड़ी भिन्न। ऊपर एक जैसा: छोटा नीचे, बड़ी भिन्न।',
    steps: [
      { t: 'अब तुलना करते हैं। दो दोस्त एक चिक्की बाँटते हैं। एक ने एक तिहाई खाई और दूसरे ने दो तिहाई। किसने ज़्यादा खाई?', b: '1/3 या 2/3?' },
      { t: 'दोनों के टुकड़े एक ही आकार के हैं, तिहाई। दो टुकड़े एक टुकड़े से ज़्यादा हैं, तो दो तिहाई ज़्यादा है।', b: '2/3 > 1/3' },
      { t: 'तो जब नीचे की संख्या एक जैसी हो, बस ऊपर की संख्या की तुलना करो। ऊपर बड़ा, तो भिन्न बड़ी।', b: 'नीचे एक जैसा: बड़ा ऊपर' },
      { t: 'तुम्हारी बारी! कौन बड़ा है, तीन बटा आठ या पाँच बटा आठ?', b: 'क्विज़: 3/8 या 5/8?', o: ['3/8', '5/8', 'दोनों बराबर'], h: 'नीचे की संख्या एक जैसी है, तो ऊपर की तुलना करो।' },
      { t: 'अब ऊपर की संख्या एक जैसी है। एक दोस्त ने पराठे का चार बटा छह खाया और दूसरे ने चार बटा पाँच। किसने ज़्यादा खाया?', b: '4/6 या 4/5?' },
      { t: '5 में कटे पराठे के टुकड़े, 6 में कटे पराठे से बड़े होते हैं। चार बड़े टुकड़े चार छोटे टुकड़ों से ज़्यादा हैं, तो चार बटा पाँच ज़्यादा है।', b: '4/5 > 4/6' },
      { t: 'तो जब ऊपर की संख्या एक जैसी हो, छोटा नीचे मतलब बड़े टुकड़े, और वही भिन्न बड़ी है।', b: 'ऊपर एक जैसा: छोटा नीचे' },
      { t: 'तुम्हारी बारी! कौन बड़ा है, एक तिहाई या एक बटा पाँच?', b: 'क्विज़: 1/3 या 1/5?', o: ['1/3', '1/5', 'दोनों बराबर'], h: '3 लोगों में बाँटने पर, 5 लोगों में बाँटने से बड़े टुकड़े मिलते हैं।' },
    ],
  },
  {
    title: 'एक से बड़ी भिन्न',
    goal: 'संख्या रेखा पर पराठों के आधे और चौथाई गिनो: 5/2 = 2 1/2, 9/4 = 2 1/4।',
    steps: [
      { t: 'अब एक से ज़्यादा वाली भिन्न। पराठे आधे-आधे कटे हैं, और माँ ने 5 आधे टुकड़े खाए। यह कितने पराठे हुए?', b: '5 आधे = ?' },
      { t: 'दो आधे मिलकर एक पराठा। तो 4 आधे यानी 2 पराठे, और 1 आधा बचा। पाँच आधे यानी ढाई पराठे।', b: '5/2 = 2 1/2' },
      { t: 'संख्या रेखा पर हर आधा एक छलांग है। आधे की पाँच छलांगें तुम्हें 0 से ढाई तक ले जाती हैं।', b: '1/2 की 5 छलांग = 2 1/2' },
      { t: 'अगर कोई 6 आधे टुकड़े खाए, तो वह छह आधे यानी पूरे 3 पराठे हैं।', b: '6/2 = 3' },
      { t: 'तुम्हारी बारी! पराठे चार-चार टुकड़ों में कटे हैं, और दादाजी ने 9 टुकड़े खाए। उन्होंने कितने पराठे खाए?', b: 'क्विज़: 9 चौथाई = ?', h: 'चार चौथाई से एक पराठा बनता है। नौ में चार के कितने समूह हैं, और कितना बचा?' },
      { t: 'एक पिज़्ज़ा 3 टुकड़ों में कटा है, और तुम्हें ऐसे 2 पिज़्ज़ा से 4 टुकड़े मिलते हैं। यह चार बटा तीन है: एक पूरा पिज़्ज़ा और एक तिहाई ज़्यादा।', b: '4/3 = 1 1/3' },
      { t: 'जब ऊपर की संख्या नीचे से बड़ी हो, तो भिन्न एक पूरे से ज़्यादा होती है, जैसे पाँच आधे या नौ चौथाई।', b: 'ऊपर > नीचे: 1 से ज़्यादा' },
      { t: 'तुम्हारी बारी! इनमें से कौन एक पूरे से ज़्यादा है?', b: 'क्विज़: 1 से ज़्यादा?', h: 'वह भिन्न ढूँढो जिसका ऊपर, नीचे से बड़ा है।' },
    ],
  },
  {
    title: '1 और आधे से तुलना',
    goal: '1 और 1/2 को आधार बनाकर जल्दी तुलना करो।',
    steps: [
      { t: 'तुलना की एक ट्रिक। सात बटा आठ, पूरे से एक टुकड़ा कम है, तो यह एक से कम है।', b: '7/8 < 1' },
      { t: 'आठ बटा छह, एक से ज़्यादा है, क्योंकि छह बटा छह से ही एक पूरा बन जाता है। तो सात बटा आठ, आठ बटा छह से कम है।', b: '7/8 < 1 < 8/6' },
      { t: 'तुम्हारी बारी! 1 की मदद से बताओ, कौन बड़ा है: आठ बटा सात या नौ बटा पंद्रह?', b: 'क्विज़: 8/7 या 9/15?', h: 'हर एक, 1 से ज़्यादा है या कम? देखो ऊपर, नीचे से बड़ा है या नहीं।' },
      { t: 'एक और ट्रिक: आधे से तुलना करो। चार बटा आठ बिल्कुल आधा है, तो पाँच बटा आठ आधे से ज़्यादा है।', b: '4/8 = 1/2, तो 5/8 > 1/2' },
      { t: 'और तीन बटा छह भी बिल्कुल आधा है। तो पाँच बटा आठ, तीन बटा छह से ज़्यादा है।', b: '5/8 > 3/6' },
      { t: 'कोई भिन्न तब बिल्कुल आधी होती है जब उसका ऊपर, नीचे का आधा हो, जैसे पाँच बटा दस या छह बटा बारह।', b: '5/10 = 6/12 = 1/2' },
      { t: 'तुम्हारी बारी! इनमें से कौन आधे से कम है?', b: 'क्विज़: 1/2 से कम?', h: '7 का आधा साढ़े तीन है। दो उससे ज़्यादा है या कम?' },
    ],
  },
  {
    title: 'यह करके देखो',
    goal: 'संख्या रेखा पर भिन्न से एक पहेली हल करो।',
    steps: [
      { t: 'आख़िरी पहेली! एक चींटी एक सेंटीमीटर का एक चौथाई लंबी है। 16 चींटियाँ एक लाइन में चलती हैं। लाइन कितनी लंबी है?', b: 'क्विज़: 16 × 1/4 सेमी = ?', o: ['4 सेमी', '16 सेमी', '2 सेमी'], h: 'एक चौथाई की चार चींटियाँ मिलकर 1 सेंटीमीटर। 16 में चार के कितने समूह हैं?' },
      { t: 'शानदार! तुमने पूरा अध्याय कर लिया: एक ही पूरा, ग्रिड, तुल्य भिन्न, तुलना, और एक से बड़ी भिन्न। अब मुझसे कोई भी डाउट पूछो!', b: 'अध्याय 2 पूरा!' },
    ],
  },
];

const HINGLISH: Part[] = [
  {
    title: 'Ek hi whole ke parts',
    goal: 'Fraction ek whole ke equal parts hote hain, aur fractions ko sirf same whole ke saath compare karte hain.',
    steps: [
      { t: 'Hi! Tumhari fractions class mein swagat hai. Hum tumhari Maths Mela book ka chapter 2, part by part padhenge. Chalo shuru karein!', b: 'Chapter 2: Fractions' },
      { t: 'Jab kisi whole ko equal parts mein kaatte hain, toh uska ek part fraction kehlata hai. 4 equal parts mein se ek part, one fourth hai.', b: '4 equal parts mein 1 = 1/4' },
      { t: 'Neeche wala number batata hai ki whole ke kitne equal parts hain. Upar wala number batata hai ki unmein se kitne parts humne liye.', b: 'upar: liye, neeche: total' },
      { t: 'Tumhari book se ek puzzle. Ek ladki kehti hai ki uski badi chocolate ka one third, uski chhoti chocolate ke half se zyada hai. Kya yeh sach ho sakta hai?', b: 'badi ka 1/3 ya chhoti ka 1/2?' },
      { t: 'Haan, ho sakta hai! Bahut badi chocolate ka one third, chhoti chocolate ke half se zyada ho sakta hai. Isliye fractions ko sirf same whole ke saath compare karte hain.', b: 'same whole se compare' },
      { t: 'Ab tumhari baari! One half aur one third ko sahi se compare karne ke liye kya same hona chahiye?', b: 'Quiz: kya same ho?', o: ['Wholes', 'Upar ke numbers', 'Colours'], h: 'Badi aur chhoti chocolate ke baare mein socho. Compare karne se pehle kya same hona chahiye?' },
    ],
  },
  {
    title: 'Grid ke saath khelo',
    goal: 'Grid ke parts shade karo aur usmein one third dhoondho.',
    steps: [
      { t: 'Ab 6 equal boxes ka ek grid. 1 box shade karo, toh tumne grid ka one sixth shade kiya.', b: '6 mein 1 box = 1/6' },
      { t: '2 boxes shade karo. Chhe mein se do boxes, teen equal groups mein se ek group ke barabar hain. Toh tumne one third shade kiya!', b: '2/6 = 1/3' },
      { t: '12 boxes ke grid mein one third matlab 4 boxes, kyunki 12 boxes se 4-4 ke 3 equal groups bante hain.', b: '4/12 = 1/3' },
      { t: 'Tumhari baari! Ek grid mein 8 equal boxes hain. Uske one fourth mein kitne boxes honge?', b: 'Quiz: 8 boxes ka 1/4?', h: 'One fourth matlab 4 equal groups mein se 1. 8 boxes ko 4 equal groups mein baanto.' },
    ],
  },
  {
    title: 'Equivalent fractions',
    goal: 'Ek hi part ke alag-alag naam ho sakte hain: 1/2 = 2/4, 1/3 = 2/6 = 3/9 = 4/12.',
    steps: [
      { t: '3 equal parts mein se ek shade karo. Phir har part ko 2 mein kaato. Ab 6 mein se 2 parts shaded hain.', b: '1/3 = 2/6' },
      { t: 'Shaded part badla nahi. Bas uska naya naam ho gaya. One third aur two sixths equivalent fractions hain: part wahi, naam alag.', b: 'equivalent = same part' },
      { t: 'Tumhare fraction kit mein, do one-fourth pieces ek one-half piece par bilkul fit ho jaate hain. Toh one half barabar hai two fourths.', b: '1/2 = 2/4' },
      { t: 'Tumhari baari! Kit se dekho, kitne one-eighth pieces milkar one fourth banate hain?', b: 'Quiz: 1/4 = ? eighths', h: 'One-fourth piece ko 2 equal pieces mein kaato. Har piece ko kya kahenge?' },
      { t: 'Parts ko baar baar kaato, toh aur naam milte hain. One third hai two sixths, three ninths, aur four twelfths.', b: '1/3 = 2/6 = 3/9 = 4/12' },
      { t: 'Pattern dikha? Upar aur neeche, dono ko same number se multiply karo. One third mein upar-neeche 4 se multiply karo, toh four twelfths milta hai.', b: '(1×4)/(3×4) = 4/12' },
      { t: 'Tumhari baari! Kaunsa fraction two fifths ke barabar hai?', b: 'Quiz: 2/5 = ?', h: 'Two fifths ke upar aur neeche ko same number, 2 se multiply karo.' },
      { t: 'Box bharo! Three fourths barabar hai kitne sixteenths?', b: 'Quiz: 3/4 = ?/16', h: 'Neeche ka 4, 16 ban gaya, matlab 4 se multiply hua. Upar ko bhi 4 se multiply karo.' },
    ],
  },
  {
    title: 'Fractions compare karna',
    goal: 'Neeche same: bada upar, bada fraction. Upar same: chhota neeche, bada fraction.',
    steps: [
      { t: 'Ab compare karte hain. Do dost ek chikki baant-te hain. Ek ne one third khaayi aur doosre ne two thirds. Kisne zyada khaayi?', b: '1/3 ya 2/3?' },
      { t: 'Dono ke pieces same size ke hain, thirds. Do pieces ek piece se zyada hain, toh two thirds zyada hai.', b: '2/3 > 1/3' },
      { t: 'Toh jab neeche ke numbers same hon, bas upar ke numbers compare karo. Bada upar, bada fraction.', b: 'neeche same: bada upar' },
      { t: 'Tumhari baari! Kaun bada hai, three eighths ya five eighths?', b: 'Quiz: 3/8 ya 5/8?', o: ['3/8', '5/8', 'Dono same'], h: 'Neeche ke numbers same hain, toh upar compare karo.' },
      { t: 'Ab upar ke numbers same hain. Ek dost ne paratha ka four sixths khaaya aur doosre ne four fifths. Kisne zyada khaaya?', b: '4/6 ya 4/5?' },
      { t: '5 mein kate paratha ke pieces, 6 mein kate paratha se bade hote hain. Chaar bade pieces chaar chhote pieces se zyada hain, toh four fifths zyada hai.', b: '4/5 > 4/6' },
      { t: 'Toh jab upar same ho, chhota neeche matlab bade pieces, aur wahi fraction bada hai.', b: 'upar same: chhota neeche' },
      { t: 'Tumhari baari! Kaun bada hai, one third ya one fifth?', b: 'Quiz: 1/3 ya 1/5?', o: ['1/3', '1/5', 'Dono same'], h: '3 logon mein baantne par, 5 logon mein baantne se bade pieces milte hain.' },
    ],
  },
  {
    title: '1 se bade fractions',
    goal: 'Number line par paratha ke halves aur fourths gino: 5/2 = 2 1/2, 9/4 = 2 1/4.',
    steps: [
      { t: 'Ab one se zyada wale fractions. Parathe halves mein kate hain, aur mummy ne 5 half pieces khaaye. Yeh kitne parathe hue?', b: '5 halves = ?' },
      { t: 'Do halves milkar ek paratha. Toh 4 halves matlab 2 parathe, aur 1 half bacha. Five halves matlab dhaai parathe.', b: '5/2 = 2 1/2' },
      { t: 'Number line par har half ek jump hai. Half ke paanch jumps tumhe 0 se dhaai tak le jaate hain.', b: '1/2 ke 5 jumps = 2 1/2' },
      { t: 'Agar koi 6 half pieces khaaye, toh woh six halves matlab poore 3 parathe hain.', b: '6/2 = 3' },
      { t: 'Tumhari baari! Parathe fourths mein kate hain, aur dadaji ne 9 pieces khaaye. Unhone kitne parathe khaaye?', b: 'Quiz: 9 fourths = ?', h: 'Four fourths se ek paratha banta hai. Nau mein chaar ke kitne groups hain, aur kitna bacha?' },
      { t: 'Ek pizza 3 slices mein kata hai, aur tumhe aise 2 pizza se 4 slices milti hain. Yeh four thirds hai: ek poora pizza aur one third zyada.', b: '4/3 = 1 1/3' },
      { t: 'Jab upar ka number neeche se bada ho, toh fraction ek whole se zyada hota hai, jaise five halves ya nine fourths.', b: 'upar > neeche: 1 se zyada' },
      { t: 'Tumhari baari! Inmein se kaun ek whole se zyada hai?', b: 'Quiz: 1 se zyada?', h: 'Woh fraction dhoondho jiska upar, neeche se bada hai.' },
    ],
  },
  {
    title: '1 aur half se compare',
    goal: '1 aur 1/2 ko reference bana kar jaldi compare karo.',
    steps: [
      { t: 'Compare karne ki ek trick. Seven eighths, whole se ek piece kam hai, toh yeh one se kam hai.', b: '7/8 < 1' },
      { t: 'Eight sixths one se zyada hai, kyunki six sixths se hi ek whole ban jaata hai. Toh seven eighths, eight sixths se kam hai.', b: '7/8 < 1 < 8/6' },
      { t: 'Tumhari baari! 1 ki help se batao, kaun bada hai: eight sevenths ya nine fifteenths?', b: 'Quiz: 8/7 ya 9/15?', h: 'Har ek, 1 se zyada hai ya kam? Dekho upar, neeche se bada hai ya nahi.' },
      { t: 'Ek aur trick: half se compare karo. Four eighths bilkul half hai, toh five eighths half se zyada hai.', b: '4/8 = 1/2, toh 5/8 > 1/2' },
      { t: 'Aur three sixths bhi bilkul half hai. Toh five eighths, three sixths se zyada hai.', b: '5/8 > 3/6' },
      { t: 'Koi fraction tab bilkul half hota hai jab uska upar, neeche ka half ho, jaise five tenths ya six twelfths.', b: '5/10 = 6/12 = 1/2' },
      { t: 'Tumhari baari! Inmein se kaun half se kam hai?', b: 'Quiz: 1/2 se kam?', h: '7 ka half saadhe teen hai. Do usse zyada hai ya kam?' },
    ],
  },
  {
    title: 'Yeh karke dekho',
    goal: 'Number line par fractions se ek puzzle solve karo.',
    steps: [
      { t: 'Last puzzle! Ek cheenti one fourth centimetre lambi hai. 16 cheentiyan ek line mein chalti hain. Line kitni lambi hai?', b: 'Quiz: 16 × 1/4 cm = ?', h: 'One fourth ki chaar cheentiyan milkar 1 centimetre. 16 mein chaar ke kitne groups hain?' },
      { t: 'Shabaash! Tumne poora chapter kar liya: same whole, grids, equivalent fractions, compare karna, aur one se bade fractions. Ab mujhse koi bhi doubt poocho!', b: 'Chapter 2 done!' },
    ],
  },
];

/** The class's own lines in each language: the doubt openers, waits, praise and sorry lines. */
export type ClassTalk = { openers: string[]; thinking: string; still: string; praise: string[]; sorry: Record<string, string>; doubt: Lesson };

const TALK: Record<Exclude<Lang, 'en'>, Omit<ClassTalk, 'doubt'> & { doubt: [string, string, string] }> = {
  hi: {
    openers: ['वाह, बहुत अच्छा सवाल!', 'चलो, साथ मिलकर पता करें!', 'चलो, भिन्न के सफ़र पर चलें!'],
    thinking: 'हम्म, ज़रा बोर्ड देखती हूँ। तुम भी मेरे साथ सोचो?',
    still: 'बस हो ही गया! मेरे साथ सोचते रहो!',
    praise: ['हमने कर दिखाया! बहुत बढ़िया!', 'हाँ! तुमने सही किया! शानदार!'],
    sorry: {
      limit: 'आज के सारे डाउट हो गए। कल फिर पूछना!',
      'off-topic': 'इस क्लास में मैं सिर्फ़ भिन्न में मदद कर सकती हूँ। भिन्न का कोई डाउट पूछो!',
      error: 'माफ़ करना, अभी मैं यह हल नहीं कर पाई। एक मिनट बाद फिर पूछो।',
    },
    doubt: ['नमस्ते! मैं तुम्हारी AI टीचर हूँ। भिन्न के बारे में कोई भी डाउट पूछो। हाथ उठाओ और बोलो, या लिखो।', 'भिन्न के बारे में पूछो!', 'मैं सुन रही हूँ। भिन्न के बारे में और कोई डाउट? हाथ उठाओ, या लिखो।'],
  },
  hinglish: {
    openers: ['Wow, bahut accha sawaal!', 'Chalo, saath mein pata karte hain!', 'Chalo, fractions ke adventure par chalein!'],
    thinking: 'Hmm, zara board dekhti hoon. Tum bhi mere saath socho?',
    still: 'Bas ho hi gaya! Mere saath sochte raho!',
    praise: ['Humne kar dikhaya! Bahut badhiya!', 'Haan! Tumne sahi kiya! Super!'],
    sorry: {
      limit: 'Aaj ke saare doubts ho gaye. Kal phir poochna!',
      'off-topic': 'Is class mein main sirf fractions mein help kar sakti hoon. Fractions ka koi doubt poocho!',
      error: 'Sorry, abhi main yeh solve nahi kar paayi. Ek minute baad phir poocho.',
    },
    doubt: ['Hi! Main tumhari AI teacher hoon. Fractions ke baare mein koi bhi doubt poocho. Raise hand karke bolo, ya type karo.', 'Fractions ke baare mein poocho!', 'Main sun rahi hoon. Fractions mein aur koi doubt? Raise hand karo, ya type karo.'],
  },
};

export function classTalk(lang: Lang): ClassTalk {
  if (lang === 'en') return { openers: OPENERS, thinking: THINKING, still: STILL_THINKING, praise: CLASS_PRAISE, sorry: DOUBT_SORRY, doubt: DOUBT_CLASS };
  const t = TALK[lang];
  const [hello, board, listening] = t.doubt;
  return {
    ...t,
    doubt: {
      ...DOUBT_CLASS,
      title: lang === 'hi' ? 'भिन्न के डाउट' : 'Fraction doubts',
      praise: t.praise,
      clips: CLASS_VOICE,
      steps: [
        { who: 'mentor', text: hello, board },
        { who: 'mentor', text: listening },
      ],
    },
  };
}

/** The Fractions class in a language: the same parts and steps as English, its words translated. */
export function fractionsClass(lang: Lang): Lesson {
  if (lang === 'en') return FRACTIONS_CLASS;
  const tr = lang === 'hi' ? HI : HINGLISH;
  const steps = PLAN.flatMap((p, i) =>
    p.steps.map((s, j) => {
      const x = tr[i]!.steps[j]!;
      return { ...s, text: x.t, board: x.b, ...(s.quiz ? { quiz: { ...s.quiz, options: x.o ?? s.quiz.options, hint: x.h ?? s.quiz.hint } } : {}) };
    }),
  );
  return {
    ...FRACTIONS_CLASS,
    title: lang === 'hi' ? 'भिन्न (कक्षा 5, NCERT)' : 'Fractions (Class 5, NCERT)',
    praise: TALK[lang].praise,
    steps,
    plan: FRACTIONS_CLASS.plan!.map((p, i) => ({ ...p, title: tr[i]!.title, goal: tr[i]!.goal })),
  };
}

/** The shape every translation must keep, for the test. */
export const translations = { hi: HI, hinglish: HINGLISH };
