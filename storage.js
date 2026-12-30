/* Local Storage + Settings + Backup/Export helper */
(function (global) {
  const LEDGER_KEY = 'kural_kanakku_entries_v1';
  const SETTINGS_KEY = 'kural_kanakku_settings_v1';

  const DEFAULT_SETTINGS = {
    voiceReply: true,
    geminiMode: 'local', // 'local' | 'proxy' | 'direct'
    geminiProxyUrl: '/api/gemini',
    geminiApiKey: '',
    // Google Drive options
    googleClientId: '',
    driveAutoSync: true,
    driveFileId: '',
    driveLastSync: '',
    // Optional Google Sheets / Apps Script Web App URL
    sheetsWebhookUrl: ''
  };

  function generateId() {
    return 'tx_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  function todayISO() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function normalizeEntry(raw) {
    const amount = Math.abs(Number(raw.amount) || 0);
    const type = raw.type === 'received' ? 'received' : 'given';
    return {
      id: raw.id || generateId(),
      date: /^\d{4}-\d{2}-\d{2}$/.test(raw.date || '') ? raw.date : todayISO(),
      person: String(raw.person || 'பெயர் இல்லை').trim(),
      type,
      amount: Math.round(amount * 100) / 100,
      note: String(raw.note || '').trim(),
      rawVoice: String(raw.rawVoice || '').trim(),
      updatedAt: raw.updatedAt || new Date().toISOString()
    };
  }

  function loadEntries() {
    try {
      const raw = localStorage.getItem(LEDGER_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.map(normalizeEntry).sort(sortEntriesDesc);
    } catch (err) {
      console.error('Failed to load entries:', err);
      return [];
    }
  }

  function saveEntries(entries) {
    const sorted = entries.map(normalizeEntry).sort(sortEntriesDesc);
    localStorage.setItem(LEDGER_KEY, JSON.stringify(sorted));
    return sorted;
  }

  function sortEntriesDesc(a, b) {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return (b.updatedAt || '').localeCompare(a.updatedAt || '');
  }

  function loadSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return { ...DEFAULT_SETTINGS };
      return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  function saveSettings(partial) {
    const merged = { ...loadSettings(), ...partial };
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(merged));
    return merged;
  }

  function computeTotals(entries) {
    let received = 0;
    let given = 0;
    for (const e of entries) {
      if (e.type === 'received') received += Number(e.amount) || 0;
      else given += Number(e.amount) || 0;
    }
    return {
      received,
      given,
      net: received - given,
      count: entries.length
    };
  }

  function buildBackupPayload(entries) {
    return {
      app: 'kural-kanakku',
      version: 1,
      exportedAt: new Date().toISOString(),
      totals: computeTotals(entries),
      entries
    };
  }

  function parseBackupJson(text) {
    const data = JSON.parse(text);
    const list = Array.isArray(data) ? data : data.entries;
    if (!Array.isArray(list)) {
      throw new Error('தவறான Backup கோப்பு.');
    }
    return list.map(normalizeEntry).sort(sortEntriesDesc);
  }

  function toCsv(entries) {
    const header = ['தேதி (Date)', 'பெயர் (Name)', 'வகை (Type)', 'தொகை (+ / -)', 'கொடுத்தது', 'வாங்கியது', 'குறிப்பு'];
    const escape = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = entries.map((e) => {
      const signed = e.type === 'received' ? e.amount : -e.amount;
      return [
        e.date,
        e.person,
        e.type === 'received' ? 'வாங்கியது (+)' : 'கொடுத்தது (-)',
        signed,
        e.type === 'given' ? e.amount : '',
        e.type === 'received' ? e.amount : '',
        e.note
      ].map(escape).join(',');
    });
    const t = computeTotals(entries);
    rows.push(['', 'மொத்தம்', '', t.net, t.given, t.received, ''].map(escape).join(','));
    // BOM so Excel opens Tamil UTF-8 correctly
    return '\uFEFF' + [header.map(escape).join(','), ...rows].join('\r\n');
  }

  function getSampleEntries() {
    const today = todayISO();
    const d1 = new Date();
    d1.setDate(d1.getDate() - 1);
    const yest = `${d1.getFullYear()}-${String(d1.getMonth() + 1).padStart(2, '0')}-${String(d1.getDate()).padStart(2, '0')}`;
    const d2 = new Date();
    d2.setDate(d2.getDate() - 3);
    const prev = `${d2.getFullYear()}-${String(d2.getMonth() + 1).padStart(2, '0')}-${String(d2.getDate()).padStart(2, '0')}`;

    return [
      {
        id: generateId(),
        date: today,
        person: 'ரமேஷ்',
        type: 'given',
        amount: 15000,
        note: 'சிமெண்ட் லோடு'
      },
      {
        id: generateId(),
        date: today,
        person: 'கார்த்திக்',
        type: 'received',
        amount: 50000,
        note: 'சைட் அட்வான்ஸ்'
      },
      {
        id: generateId(),
        date: yest,
        person: 'முருகன்',
        type: 'given',
        amount: 8500,
        note: 'கொத்தனார் கூலி'
      },
      {
        id: generateId(),
        date: prev,
        person: 'சுரேஷ்',
        type: 'given',
        amount: 12000,
        note: 'மணல் & ஜல்லி'
      }
    ].map(normalizeEntry);
  }

  global.LedgerStorage = {
    todayISO,
    generateId,
    normalizeEntry,
    loadEntries,
    saveEntries,
    loadSettings,
    saveSettings,
    computeTotals,
    buildBackupPayload,
    parseBackupJson,
    toCsv,
    getSampleEntries
  };
})(window);
