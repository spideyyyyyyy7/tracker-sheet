/* Tamil / Tanglish / English Voice Parser & Local Q&A Engine + Optional Gemini AI */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.LedgerParser = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  const MONTHS_TA = [
    'ஜனவரி', 'பிப்ரவரி', 'மார்ச்', 'ஏப்ரல்', 'மே', 'ஜூன்',
    'ஜூலை', 'ஆகஸ்ட்', 'செப்டம்பர்', 'அக்டோபர்', 'நவம்பர்', 'டிசம்பர்'
  ];

  const MONTHS_EN = {
    jan: 1, january: 1, 'ஜனவரி': 1,
    feb: 2, february: 2, 'பிப்ரவரி': 2,
    mar: 3, march: 3, 'மார்ச்': 3,
    apr: 4, april: 4, 'ஏப்ரல்': 4,
    may: 5, 'மே': 5,
    jun: 6, june: 6, 'ஜூன்': 6,
    jul: 7, july: 7, 'ஜூலை': 7,
    aug: 8, august: 8, 'ஆகஸ்ட்': 8,
    sep: 9, sept: 9, september: 9, 'செப்டம்பர்': 9,
    oct: 10, october: 10, 'அக்டோபர்': 10,
    nov: 11, november: 11, 'நவம்பர்': 11,
    dec: 12, december: 12, 'டிசம்பர்': 12
  };

  const RECEIVED_WORDS = [
    'வாங்கினோம்', 'வாங்கியிருக்கோம்', 'வாங்கிருக்கோம்', 'வாங்கினேன்', 'வாங்கிட்டோம்', 'வாங்கி',
    'வந்தது', 'வந்திருக்கு', 'கிடைத்தது', 'கிடைச்சுது', 'பெற்றோம்', 'வரவு', 'பிளஸ்',
    'plus', 'received', 'got', 'income', 'credit', 'vaanginom', 'vaangi', 'vanthathu', 'varavu',
    'கிட்ட இருந்து', 'இருந்து', 'அனுப்பினார்', 'அனுப்பினாங்க', 'கொடுத்தார்', 'கொடுத்தாங்க', 'தந்தார்', 'தந்தாங்க'
  ];

  const GIVEN_WORDS = [
    'கொடுத்தோம்', 'கொடுத்திருக்கோம்', 'கொடுத்தாச்சு', 'கொடுத்தேன்', 'கொடுத்துட்டோம்',
    'அனுப்பினோம்', 'அனுப்பிருக்கோம்', 'அனுப்பியிருக்கோம்', 'அனுப்பினேன்', 'அனுப்பியாச்சு',
    'செலவு', 'செலவாச்சு', 'பணம் போட்டோம்', 'போட்டோம்', 'கட்டினோம்', 'மைனஸ்',
    'minus', 'given', 'paid', 'sent', 'expense', 'debit', 'koduthom', 'anuppinom', 'selavu'
  ];

  const NOISE_WORDS = [
    'இன்று', 'இன்னிக்கு', 'நேற்று', 'நேத்து', 'முந்தாநேற்று', 'நாளை', 'தேதி', 'ஆம்', 'ம்',
    'தாம்', 'ரூபாய்', 'ரூபா', 'ரூ', 'காசு', 'பணம்', 'அமௌன்ட்', 'மட்டும்', 'அனுப்ப', 'அனுப்பி',
    'இருக்கோம்', 'இருக்கு', 'இருந்து', 'கிட்ட', 'கிட்டே', 'வந்து', 'நாம்', 'நம்ம', 'நாங்கள்',
    'உங்களுக்கு', 'எனக்கு', 'அவருக்கு', 'அவங்களுக்கு', 'நபருக்கு', 'பெயர்', 'பேர்', 'இந்த', 'அந்த',
    'எவ்வளவு', 'யார்', 'யாருக்கு', 'கணக்கு', 'மொத்தம்', 'மொத்த', 'இருப்பு', 'என்ன', 'சொல்லு',
    'காட்டு', 'தேடு', 'பார்', 'மட்டும்', 'rs', 'inr', 'rupees', 'rupee', 'amount', 'date',
    'today', 'yesterday', 'to', 'from', 'for', 'the', 'we', 'gave', 'paid', 'sent', 'got',
    'received', 'plus', 'minus', 'and', 'on', 'in', 'ku', 'kitta', 'irundhu', 'irunthu',
    'koduthom', 'koduthirukom', 'vaanginom', 'vaangirukom', 'anuppinom', 'anuppirukom',
    'pannom', 'pottu', 'potom', 'kattinom', 'varavu', 'selavu', 'la', 'le', 'ஆயிரம்', 'லட்சம்', 'நூறு', 'அரை'
  ];

  const SUFFIXES_TA = ['ுக்கும்', 'க்குன்னு', 'க்குனு', 'உக்கு', 'ுக்காக', 'க்காக', 'ுக்கு', 'ிற்கு', 'க்கு', 'கிட்ட', 'இடம்', 'இலிருந்து', 'லிருந்து', 'இருந்து', 'ஆல்', 'உடன்'];

  function pad(n) {
    return String(n).padStart(2, '0');
  }

  function toISO(y, m, d) {
    return `${y}-${pad(m)}-${pad(d)}`;
  }

  function formatDisplayDate(iso) {
    const [y, m, d] = (iso || '').split('-').map(Number);
    if (!y || !m || !d) return iso;
    return `${d} ${MONTHS_TA[m - 1] || m}`;
  }

  function formatINR(num) {
    const val = Math.abs(Number(num) || 0);
    return '₹' + val.toLocaleString('en-IN', { maximumFractionDigits: 2 });
  }

  function parseDateFromText(text, refDate) {
    const now = refDate ? new Date(refDate) : new Date();
    const t = text.toLowerCase();

    if (/நேற்று|நேத்து|yesterday|netru|nethu/i.test(t)) {
      const d = new Date(now);
      d.setDate(d.getDate() - 1);
      return { iso: toISO(d.getFullYear(), d.getMonth() + 1, d.getDate()), explicit: true };
    }
    if (/முந்தாநேத்து|முந்தாநேற்று|day before/i.test(t)) {
      const d = new Date(now);
      d.setDate(d.getDate() - 2);
      return { iso: toISO(d.getFullYear(), d.getMonth() + 1, d.getDate()), explicit: true };
    }
    if (/இன்று|இன்னிக்கு|today|inniku|indru/i.test(t)) {
      return { iso: toISO(now.getFullYear(), now.getMonth() + 1, now.getDate()), explicit: true };
    }

    // YYYY-MM-DD
    const isoMatch = t.match(/(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/);
    if (isoMatch) {
      return { iso: toISO(Number(isoMatch[1]), Number(isoMatch[2]), Number(isoMatch[3])), explicit: true };
    }

    // DD/MM/YYYY or DD/MM
    const slashMatch = t.match(/(\d{1,2})[-\/\.](\d{1,2})(?:[-\/\.](\d{2,4}))?/);
    if (slashMatch) {
      const day = Number(slashMatch[1]);
      const month = Number(slashMatch[2]);
      let year = slashMatch[3] ? Number(slashMatch[3]) : now.getFullYear();
      if (year < 100) year += 2000;
      if (day >= 1 && day <= 31 && month >= 1 && month <= 12) {
        return { iso: toISO(year, month, day), explicit: true };
      }
    }

    // "12 ஆம் தேதி" / "12-ஆம் தேதி" / "12ஆம் தேதி" / "12 தேதி" / "12 அன்று" / "12th"
    const taDayMatch = t.match(/(\d{1,2})\s*[-\s]*(?:ஆம்|ம்|ஆவது|தாம்|th|st|nd|rd)?\s*(?:தேதி|திதி|thethi|தேதியா|தேதியில|அன்று|அன்னைக்கு)/i);
    if (taDayMatch) {
      const day = Number(taDayMatch[1]);
      if (day >= 1 && day <= 31) {
        let month = now.getMonth() + 1;
        let year = now.getFullYear();
        // Check if month name is also mentioned
        for (const [key, mNum] of Object.entries(MONTHS_EN)) {
          if (t.includes(key)) {
            month = mNum;
            break;
          }
        }
        // If spoken day is in future (> today) and no month name, assume last month if far ahead
        if (month === now.getMonth() + 1 && day > now.getDate() + 1) {
          month -= 1;
          if (month < 1) {
            month = 12;
            year -= 1;
          }
        }
        return { iso: toISO(year, month, day), explicit: true };
      }
    }

    // Tamil spoken day words (e.g., "பன்னிரண்டாம் தேதி")
    const TA_ORDINAL_DAYS = {
      'ஒன்றாம்': 1, 'ஒண்ணாம்': 1, 'இரண்டாம்': 2, 'ரெண்டாம்': 2, 'மூன்றாம்': 3, 'மூணாம்': 3,
      'நான்காம்': 4, 'நாலாம்': 4, 'ஐந்தாம்': 5, 'அஞ்சாம்': 5, 'ஆறாம்': 6, 'ஏழாம்': 7,
      'எட்டாம்': 8, 'ஒன்பதாம்': 9, 'பத்தாம்': 10, 'பதினொன்றாம்': 11, 'பன்னிரண்டாம்': 12,
      'பன்னெண்டாம்': 12, 'பதிமூன்றாம்': 13, 'பதினான்காம்': 14, 'பதினைந்தாம்': 15,
      'பதினாறாம்': 16, 'பதினேழாம்': 17, 'பதினெட்டாம்': 18, 'பத்தொன்பதாம்': 19, 'இருபதாம்': 20,
      'இருபத்தி ஒன்றாம்': 21, 'இருபத்தி இரண்டாம்': 22, 'இருபத்தி மூன்றாம்': 23,
      'இருபத்தி நான்காம்': 24, 'இருபத்தி ஐந்தாம்': 25, 'இருபத்தி ஆறாம்': 26,
      'இருபத்தி ஏழாம்': 27, 'இருபத்தி எட்டாம்': 28, 'இருபத்தி ஒன்பதாம்': 29, 'முப்பதாம்': 30,
      'முப்பத்தி ஒன்றாம்': 31
    };
    for (const [word, day] of Object.entries(TA_ORDINAL_DAYS)) {
      if (t.includes(word)) {
        let month = now.getMonth() + 1;
        let year = now.getFullYear();
        if (day > now.getDate() + 1) {
          month -= 1;
          if (month < 1) {
            month = 12;
            year -= 1;
          }
        }
        return { iso: toISO(year, month, day), explicit: true };
      }
    }

    // "12 Dec" or "டிசம்பர் 12"
    for (const [key, mNum] of Object.entries(MONTHS_EN)) {
      if (t.includes(key)) {
        const re1 = new RegExp(`(\\d{1,2})\\s*${key}`, 'i');
        const re2 = new RegExp(`${key}\\s*(\\d{1,2})`, 'i');
        const m = t.match(re1) || t.match(re2);
        if (m) {
          const day = Number(m[1]);
          if (day >= 1 && day <= 31) {
            return { iso: toISO(now.getFullYear(), mNum, day), explicit: true };
          }
        }
      }
    }

    return { iso: toISO(now.getFullYear(), now.getMonth() + 1, now.getDate()), explicit: false };
  }

  function parseAmountFromText(text) {
    const cleaned = text.replace(/,/g, '');

    // Remove obvious dates so day numbers aren't mistaken for amounts
    const withoutDates = cleaned
      .replace(/\d{4}[-\/]\d{1,2}[-\/]\d{1,2}/g, ' ')
      .replace(/\d{1,2}[-\/\.]\d{1,2}(?:[-\/\.]\d{2,4})?/g, ' ')
      .replace(/\d{1,2}\s*(?:ஆம்|ம்|ஆவது|தாம்|th|st|nd|rd)?\s*(?:தேதி|திதி|thethi)/gi, ' ');

    // Patterns with multipliers: "10 ஆயிரம்", "2 லட்சம்", "1.5 k", "15k", "15 thousand", "2 lakh"
    // Note: JS \b does not match Tamil Unicode boundaries, so use (?=\s|$|[.,?!])
    const lakhMatch = withoutDates.match(/(\d+(?:\.\d+)?)\s*(?:லட்சம்|இலட்சம்|லட்ச|lakh|lakhs|lac|lacs)(?=\s|$|[.,?!])/i);
    if (lakhMatch) return Math.round(Number(lakhMatch[1]) * 100000);

    const kMatch = withoutDates.match(/(\d+(?:\.\d+)?)\s*(?:ஆயிரம்|ஆயிரத்து|thousand|aayiram|k)(?=\s|$|[.,?!])/i);
    if (kMatch) {
      const base = Number(kMatch[1]) * 1000;
      const tail = withoutDates.slice((kMatch.index || 0) + kMatch[0].length);
      const extraNum = tail.match(/^\s*(\d{1,3})(?=\s|$|[.,?!])/);
      return Math.round(base + (extraNum ? Number(extraNum[1]) : 0));
    }

    const hunMatch = withoutDates.match(/(\d+(?:\.\d+)?)\s*(?:நூறு|நூற்று|hundred|nooru)(?=\s|$|[.,?!])/i);
    if (hunMatch) return Math.round(Number(hunMatch[1]) * 100);

    // Handle standalone Tamil multiplier words
    if (/அரை\s*லட்சம்/i.test(withoutDates)) return 50000;
    if (/ஒரு\s*லட்சம்/i.test(withoutDates)) return 100000;
    if (/பத்து\s*ஆயிரம்/i.test(withoutDates)) return 10000;
    if (/ஐந்து\s*ஆயிரம்|அஞ்சு\s*ஆயிரம்/i.test(withoutDates)) return 5000;
    if (/ஒரு\s*ஆயிரம்|ஓராயிரம்/i.test(withoutDates)) return 1000;

    // Otherwise pick the largest number remaining (currency amounts are typically larger than day/count numbers)
    const nums = (withoutDates.match(/\d+(?:\.\d+)?/g) || []).map(Number).filter((n) => n > 0);
    if (nums.length === 0) return 0;
    return Math.max(...nums);
  }

  function detectType(text) {
    const t = text.toLowerCase();
    // Check explicit received phrases first (e.g., "கிட்ட இருந்து ... வாங்கினோம்")
    for (const w of RECEIVED_WORDS) {
      if (t.includes(w.toLowerCase())) return 'received';
    }
    for (const w of GIVEN_WORDS) {
      if (t.includes(w.toLowerCase())) return 'given';
    }
    if (t.includes('+')) return 'received';
    if (t.includes('-')) return 'given';
    return 'given'; // default for construction expenses/payments
  }

  function cleanPersonSuffix(word) {
    let w = word.replace(/[.,?!:;'"()\[\]{}\-+]/g, '').trim();
    const pulliForms = ['ுக்கும்', 'ுக்காக', 'ுக்கு', 'ிற்கு'];
    // Strip Tamil dative/ablative case endings for cleaner ledger names
    for (const suf of SUFFIXES_TA) {
      if (w.endsWith(suf) && w.length - suf.length >= 2) {
        w = w.slice(0, -suf.length);
        // When stripping u-vowel dative ("ரமேஷ"+"ுக்கு", "முருகன"+"ுக்கு"), restore pulli ("ரமேஷ்", "முருகன்")
        if (pulliForms.includes(suf)) {
          if (suf === 'ிற்கு' && w.endsWith('த்த')) {
            w = w.slice(0, -3) + 'ம்'; // செல்வத்த -> செல்வம்
          } else {
            const last = w.charCodeAt(w.length - 1);
            if (last >= 0x0B95 && last <= 0x0BB9) {
              w = w + '\u0BCD';
            }
          }
        }
        break;
      }
    }
    return w;
  }

  function extractPerson(text, knownNames = []) {
    const lower = text.toLowerCase();
    // 1. Check exact/substring match with existing ledger names first (best accuracy for elderly users!)
    const sortedKnown = [...new Set(knownNames)].filter(Boolean).sort((a, b) => b.length - a.length);
    for (const name of sortedKnown) {
      const cleanName = name.toLowerCase();
      if (cleanName.length >= 2 && lower.includes(cleanName)) {
        return name;
      }
      // Also match stem without trailing pulli/u
      const stem = cleanName.replace(/[ு்]$/, '');
      if (stem.length >= 3 && lower.includes(stem)) {
        return name;
      }
    }

    // 2. Tokenize and strip dates, numbers, and noise words
    const stripped = text
      .replace(/\d{4}[-\/]\d{1,2}[-\/]\d{1,2}/g, ' ')
      .replace(/\d{1,2}[-\/\.]\d{1,2}(?:[-\/\.]\d{2,4})?/g, ' ')
      .replace(/₹|\d+/g, ' ');

    const tokens = stripped.split(/\s+/).filter(Boolean);
    const noiseSet = new Set([
      ...NOISE_WORDS.map((w) => w.toLowerCase()),
      ...RECEIVED_WORDS.map((w) => w.toLowerCase()),
      ...GIVEN_WORDS.map((w) => w.toLowerCase())
    ]);

    for (const rawTok of tokens) {
      const tokLower = rawTok.toLowerCase().replace(/[.,?!:;'"()\[\]{}\-+]/g, '');
      if (!tokLower || tokLower.length < 2) continue;
      if (noiseSet.has(tokLower)) continue;
      if (MONTHS_EN[tokLower]) continue;
      const cleaned = cleanPersonSuffix(rawTok);
      if (cleaned && cleaned.length >= 2 && !noiseSet.has(cleaned.toLowerCase())) {
        return cleaned;
      }
    }

    return '';
  }

  const REASON_MAP_TA = {
    'சிமெண்ட்': 'சிமெண்ட்', 'சிமென்ட்': 'சிமெண்ட்', 'cement': 'சிமெண்ட்',
    'மணல்': 'மணல்', 'sand': 'மணல்', 'msand': 'எம்சாண்ட்', 'm-sand': 'எம்சாண்ட்', 'எம்சாண்ட்': 'எம்சாண்ட்',
    'ஜல்லி': 'ஜல்லி', 'jelly': 'ஜல்லி',
    'செங்கல்': 'செங்கல்', 'brick': 'செங்கல்', 'bricks': 'செங்கல்',
    'கம்பி': 'கம்பி', 'steel': 'கம்பி', 'rod': 'கம்பி',
    'கூலி': 'கூலி', 'labour': 'கூலி', 'labor': 'கூலி', 'wage': 'கூலி', 'wages': 'கூலி',
    'சம்பளம்': 'சம்பளம்', 'salary': 'சம்பளம்',
    'கொத்தனார்': 'கொத்தனார்', 'mason': 'கொத்தனார்',
    'மேஸ்திரி': 'மேஸ்திரி', 'mistri': 'மேஸ்திரி',
    'பெயிண்ட்': 'பெயிண்ட்', 'பெயின்ட்': 'பெயிண்ட்', 'paint': 'பெயிண்ட்',
    'பைப்': 'பைப்', 'pipe': 'பைப்', 'plumbing': 'பிளம்பிங்',
    'எலக்ட்ரிகல்': 'எலக்ட்ரிகல்', 'வயரிங்': 'வயரிங்', 'electric': 'எலக்ட்ரிகல்', 'electrical': 'எலக்ட்ரிகல்',
    'டைல்ஸ்': 'டைல்ஸ்', 'tiles': 'டைல்ஸ்',
    'டிரான்ஸ்போர்ட்': 'டிரான்ஸ்போர்ட்', 'transport': 'டிரான்ஸ்போர்ட்',
    'வாடகை': 'வாடகை', 'rent': 'வாடகை',
    'அட்வான்ஸ்': 'அட்வான்ஸ்', 'advance': 'அட்வான்ஸ்',
    'லோடு': 'லோடு', 'load': 'லோடு',
    'சாப்பாடு': 'சாப்பாடு', 'food': 'சாப்பாடு',
    'பில்': 'பில்', 'bill': 'பில்',
    'மெட்டீரியல்': 'மெட்டீரியல்', 'material': 'மெட்டீரியல்',
    'வண்டி': 'வண்டி', 'lorry': 'லாரி', 'tipper': 'டிப்பர்', 'tractor': 'டிராக்டர்', 'auto': 'ஆட்டோ', 'jcb': 'ஜேசிபி',
    'மரம்': 'மரம்', 'wood': 'மரம்',
    'கதவு': 'கதவு', 'door': 'கதவு',
    'ஜன்னல்': 'ஜன்னல்', 'window': 'ஜன்னல்',
    'கல்': 'கல்',
    'கான்கிரீட்': 'கான்கிரீட்', 'concrete': 'கான்கிரீட்',
    'வெல்டிங்': 'வெல்டிங்', 'welding': 'வெல்டிங்',
    'கிரேன்': 'கிரேன்',
    'டீசல்': 'டீசல்', 'diesel': 'டீசல்',
    'பெட்ரோல்': 'பெட்ரோல்', 'petrol': 'பெட்ரோல்',
    'மிஷின்': 'மிஷின்', 'வேலை': 'வேலை', 'work': 'வேலை',
    'கரண்ட்': 'கரண்ட்', 'போரிங்': 'போரிங்'
  };

  function extractNote(text, person = '') {
    const lower = text.toLowerCase();
    const found = [];

    // 1. Match known construction purpose/reason keywords — always normalize to TAMIL
    for (const [kw, taWord] of Object.entries(REASON_MAP_TA)) {
      if (lower.includes(kw.toLowerCase())) {
        if (!found.includes(taWord)) {
          found.push(taWord);
        }
      }
    }
    if (found.length > 0) {
      return found.slice(0, 3).join(', ');
    }

    // 2. Fallback: keep only Tamil-script descriptive tokens (never save stray English)
    const stripped = text
      .replace(/\d{4}[-\/]\d{1,2}[-\/]\d{1,2}/g, ' ')
      .replace(/\d{1,2}[-\/\.]\d{1,2}(?:[-\/\.]\d{2,4})?/g, ' ')
      .replace(/₹|\d+/g, ' ');
    const noiseSet = new Set([
      ...NOISE_WORDS.map((w) => w.toLowerCase()),
      ...RECEIVED_WORDS.map((w) => w.toLowerCase()),
      ...GIVEN_WORDS.map((w) => w.toLowerCase()),
      'எதுக்கு', 'எதற்காக', 'எதுக்காக', 'காரணம்', 'காரணத்திற்கு'
    ]);
    const personStem = person ? person.toLowerCase().replace(/[ு்]$/, '') : '';
    const extraTokens = [];
    for (const rawTok of stripped.split(/\s+/).filter(Boolean)) {
      const cleanRaw = rawTok.replace(/[.,?!:;'"()\[\]{}\-+]/g, '');
      const cleaned = cleanRaw.toLowerCase();
      if (!cleaned || cleaned.length < 2) continue;
      if (!/[\u0B80-\u0BFF]/.test(cleanRaw)) continue; // Tamil script only
      if (noiseSet.has(cleaned) || MONTHS_EN[cleaned]) continue;
      if (personStem && cleaned.includes(personStem)) continue;
      extraTokens.push(cleanRaw);
    }
    return extraTokens.slice(0, 3).join(' ').trim();
  }

  function parseEntryLocal(text, knownNames = [], refDate) {
    const dateInfo = parseDateFromText(text, refDate);
    const amount = parseAmountFromText(text);
    const type = detectType(text);
    const person = extractPerson(text, knownNames) || '';
    const note = extractNote(text, person);

    return {
      date: dateInfo.iso,
      person,
      type,
      amount,
      note,
      rawVoice: text.trim()
    };
  }

  function buildBreakdownText(items, includeDate) {
    if (!items || items.length === 0) return '';
    // Keep note/reason distinct so spoken answer explicitly says WHO, AMOUNT, and WHY
    const map = new Map();
    for (const e of items) {
      const noteKey = String(e.note || '').trim();
      const key = includeDate
        ? `${e.date}||${e.person}||${e.type}||${noteKey}`
        : `${e.person}||${e.type}||${noteKey}`;
      if (!map.has(key)) {
        map.set(key, {
          date: e.date,
          person: e.person,
          type: e.type,
          note: noteKey,
          amount: 0
        });
      }
      map.get(key).amount += Number(e.amount) || 0;
    }

    return [...map.values()]
      .slice(0, 12)
      .map((row) => {
        const action = row.type === 'received' ? 'கிட்ட இருந்து வாங்கினது' : 'கொடுத்தது';
        const datePrefix = includeDate ? `${formatDisplayDate(row.date)}: ` : '';
        const reasonPart = row.note ? ` (${row.note} காரணத்திற்கு)` : '';
        return `${datePrefix}${row.person} - ${action} ${row.amount} ரூபாய்${reasonPart}`;
      })
      .join(', ');
  }

  function buildPersonBreakdown(items) {
    return items
      .slice(0, 10)
      .map((e) => {
        const action = e.type === 'received' ? 'வாங்கியது' : 'கொடுத்தது';
        const reasonPart = e.note ? ` (${e.note} காரணத்திற்கு)` : '';
        return `${formatDisplayDate(e.date)} அன்று ${e.amount} ரூபாய் ${action}${reasonPart}`;
      })
      .join(', ');
  }

  function answerQuestionLocal(question, entries, refDate) {
    const t = question.toLowerCase();
    const knownNames = [...new Set(entries.map((e) => e.person))];
    const dateInfo = parseDateFromText(question, refDate);

    // Detect if asking specifically about a person
    let matchedPerson = '';
    const sortedKnown = knownNames.sort((a, b) => b.length - a.length);
    for (const name of sortedKnown) {
      const cleanName = name.toLowerCase();
      const stem = cleanName.replace(/[ு்]$/, '');
      if ((cleanName.length >= 2 && t.includes(cleanName)) || (stem.length >= 3 && t.includes(stem))) {
        matchedPerson = name;
        break;
      }
    }

    const askGiven = /கொடுத்த|அனுப்பி|செலவு|paid|given|sent|koduth|anuppi|யாருக்கு|யாருக்கெல்லாம்|எவருக்கு/i.test(t);
    const askReceived = /வாங்கி|வந்த|கிடைத்த|வரவு|received|got|vaangi|யார் கிட்ட|யாரிடம்/i.test(t);
    const askWho = /யார்|யாருக்கு|யாருக்கெல்லாம்|யாரிடம்|who|list|விவரம்|பேர்|பெயர்/i.test(t);
    const askWhy = /எதுக்கு|எதற்காக|எதுக்காக|காரணம்|why|reason|purpose|for what/i.test(t);
    const filterType = askGiven && !askReceived ? 'given' : askReceived && !askGiven ? 'received' : 'all';

    let filtered = [...entries];
    const parts = [];

    if (dateInfo.explicit) {
      filtered = filtered.filter((e) => e.date === dateInfo.iso);
      parts.push(formatDisplayDate(dateInfo.iso));
    }

    if (matchedPerson) {
      filtered = filtered.filter((e) => e.person.toLowerCase() === matchedPerson.toLowerCase());
      parts.push(matchedPerson);
    }

    if (filterType !== 'all') {
      filtered = filtered.filter((e) => e.type === filterType);
    }

    const label = parts.join(' - ') || 'மொத்தக் கணக்கு';

    if (filtered.length === 0) {
      const verb = filterType === 'given' ? 'கொடுத்த' : filterType === 'received' ? 'வாங்கிய' : '';
      return {
        answer: `${label}: ${verb ? verb + ' ' : ''}எந்தப் பதிவும் இல்லை.`,
        matchedIds: [],
        filterDate: dateInfo.explicit ? dateInfo.iso : '',
        filterPerson: matchedPerson
      };
    }

    const sumGiven = filtered.filter((e) => e.type === 'given').reduce((s, e) => s + e.amount, 0);
    const sumReceived = filtered.filter((e) => e.type === 'received').reduce((s, e) => s + e.amount, 0);
    const net = sumReceived - sumGiven;

    // ALWAYS include recipient/sender names, amounts, and reasons (note)
    const detailsWithDate = buildBreakdownText(filtered, true);
    const detailsSameDate = buildBreakdownText(filtered, false);

    let answer = '';
    if (dateInfo.explicit && !matchedPerson) {
      if (filterType === 'given') {
        answer = `${formatDisplayDate(dateInfo.iso)} அன்று ${detailsSameDate}. மொத்தம் கொடுத்தது ${sumGiven} ரூபாய்.`;
      } else if (filterType === 'received') {
        answer = `${formatDisplayDate(dateInfo.iso)} அன்று ${detailsSameDate}. மொத்தம் வாங்கியது ${sumReceived} ரூபாய்.`;
      } else {
        answer = `${formatDisplayDate(dateInfo.iso)} அன்று ${detailsSameDate}. மொத்தம் கொடுத்தது ${sumGiven} ரூபாய், வாங்கியது ${sumReceived} ரூபாய்.`;
      }
    } else if (matchedPerson) {
      const who = dateInfo.explicit ? `${formatDisplayDate(dateInfo.iso)} அன்று ${matchedPerson}` : matchedPerson;
      const personDetails = buildPersonBreakdown(filtered, matchedPerson);
      if (filterType === 'given') {
        answer = `${who}: ${personDetails}. மொத்தம் கொடுத்தது ${sumGiven} ரூபாய்.`;
      } else if (filterType === 'received') {
        answer = `${who}: ${personDetails}. மொத்தம் வாங்கியது ${sumReceived} ரூபாய்.`;
      } else if (askWhy) {
        answer = `${who}: ${personDetails}.`;
      } else {
        answer = `${who} கணக்கு: ${personDetails}. கொடுத்தது ${sumGiven} ரூபாய், வாங்கியது ${sumReceived} ரூபாய். நிகர இருப்பு ${net >= 0 ? 'பிளஸ் ' : 'மைனஸ் '}${Math.abs(net)} ரூபாய்.`;
      }
    } else {
      if (filterType === 'given') {
        answer = `இதுவரை ${detailsWithDate}. மொத்தம் கொடுத்தது ${sumGiven} ரூபாய்.`;
      } else if (filterType === 'received') {
        answer = `இதுவரை ${detailsWithDate}. மொத்தம் வாங்கியது ${sumReceived} ரூபாய்.`;
      } else if (askWho || askWhy) {
        answer = `இதுவரை ${detailsWithDate}. மொத்தம் வாங்கியது ${sumReceived} ரூபாய், கொடுத்தது ${sumGiven} ரூபாய்.`;
      } else {
        answer = `மொத்தக் கணக்கு: ${detailsWithDate}. வாங்கியது ${sumReceived} ரூபாய், கொடுத்தது ${sumGiven} ரூபாய். நிகர இருப்பு ${net >= 0 ? 'பிளஸ் ' : 'மைனஸ் '}${Math.abs(net)} ரூபாய்.`;
      }
    }

    return {
      answer,
      matchedIds: filtered.map((e) => e.id),
      filterDate: dateInfo.explicit ? dateInfo.iso : '',
      filterPerson: matchedPerson
    };
  }

  async function callGemini(settings, payload) {
    const mode = settings.geminiMode || 'local';
    if (mode === 'local') return null;

    if (mode === 'proxy') {
      const url = (settings.geminiProxyUrl || '/api/gemini').trim();
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error('Gemini proxy பிழை (' + res.status + ')');
      return res.json();
    }

    if (mode === 'direct') {
      const key = (settings.geminiApiKey || '').trim();
      if (!key) return null;
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(key)}`;
      const prompt = payload.task === 'parse'
        ? buildParsePrompt(payload.text, payload.today, payload.knownNames)
        : buildAskPrompt(payload.question, payload.today, payload.entries);

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0.1 }
        })
      });
      if (!res.ok) throw new Error('Gemini API பிழை (' + res.status + ')');
      const data = await res.json();
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
      return JSON.parse(text);
    }

    return null;
  }

  function buildParsePrompt(text, today, knownNames = []) {
    return `You are a Tamil construction account ledger parser.
Today's date is ${today}.
Known people names: ${knownNames.join(', ') || 'none'}.
Extract ONE transaction from this spoken Tamil/Tanglish/English text:
"${text}"

Return ONLY strict JSON:
{
  "date": "YYYY-MM-DD",
  "person": "Name written ONLY in Tamil script (never English, e.g., ரமேஷ், மாலிக்)",
  "type": "given" or "received",
  "amount": number (positive integer/float, no commas),
  "note": "short reason written ONLY in Tamil script (e.g., சிமெண்ட், கூலி, மணல்), else empty string"
}
Rules: ALWAYS transliterate/translate person and note into TAMIL script — never save English words. கொடுத்தோம்/அனுப்பினோம்/செலவு/paid/minus => "given". வாங்கினோம்/வந்தது/வரவு/plus => "received".`;
  }

  function buildAskPrompt(question, today, entries = []) {
    const compact = entries.slice(0, 300).map((e) => ({
      id: e.id,
      date: e.date,
      person: e.person,
      type: e.type,
      amount: e.amount,
      note: e.note
    }));
    return `You are a warm, respectful Tamil accounting assistant speaking to elderly construction owners.
Today is ${today}.
Ledger entries JSON: ${JSON.stringify(compact)}
User voice question: "${question}"

Calculate accurately from the entries and return ONLY strict JSON:
{
  "answer": "Short, clear spoken Tamil answer using ரூபாய் (no markdown, easy to read aloud)",
  "matchedIds": ["matching entry id strings"]
}`;
  }

  return {
    MONTHS_TA,
    formatDisplayDate,
    formatINR,
    parseEntryLocal,
    answerQuestionLocal,
    callGemini
  };
});
