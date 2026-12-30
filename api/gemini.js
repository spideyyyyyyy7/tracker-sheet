// Optional Vercel Serverless Function to keep GEMINI_API_KEY hidden on the server.
// Set GEMINI_API_KEY in Vercel -> Project Settings -> Environment Variables.

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'GEMINI_API_KEY not configured on server' });
  }

  const { task, text, question, today, knownNames = [], entries = [] } = req.body || {};

  let prompt = '';
  if (task === 'parse') {
    prompt = `You are a Tamil construction account ledger parser.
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
  } else if (task === 'ask') {
    const compact = entries.slice(0, 300).map((e) => ({
      id: e.id,
      date: e.date,
      person: e.person,
      type: e.type,
      amount: e.amount,
      note: e.note
    }));
    prompt = `You are a warm, respectful Tamil accounting assistant speaking to elderly construction owners.
Today is ${today}.
Ledger entries JSON: ${JSON.stringify(compact)}
User voice question: "${question}"

Calculate accurately from the entries and return ONLY strict JSON:
{
  "answer": "Short, clear spoken Tamil answer using ரூபாய் (no markdown, easy to read aloud)",
  "matchedIds": ["matching entry id strings"]
}`;
  } else {
    return res.status(400).json({ error: 'Invalid task' });
  }

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.1 }
      })
    });

    if (!response.ok) {
      const errText = await response.text();
      return res.status(response.status).json({ error: errText });
    }

    const data = await response.json();
    const raw = data.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
    return res.status(200).json(JSON.parse(raw));
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
