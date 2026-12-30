/* Main Application Controller — தமிழ் குரல் கணக்கு */
(function () {
  const {
    todayISO,
    generateId,
    loadEntries,
    saveEntries,
    loadSettings,
    saveSettings,
    computeTotals,
    buildBackupPayload,
    parseBackupJson,
    toCsv,
    getSampleEntries
  } = window.LedgerStorage;

  const {
    formatDisplayDate,
    formatINR,
    parseEntryLocal,
    answerQuestionLocal,
    callGemini
  } = window.LedgerParser;

  const { startListening, stopListening, speakTamil } = window.LedgerVoice;
  const Drive = window.DriveSync;

  let entries = loadEntries();
  let settings = loadSettings();
  let currentFilter = 'all'; // 'all' | 'given' | 'received' | 'by-name' | 'by-date'
  let selectedPerson = '';
  let selectedDate = '';
  let searchQuery = '';
  let highlightedIds = new Set();
  let confirmType = 'given';
  let confirmRawVoice = '';
  let editId = null;
  let editType = 'given';
  let lastAnswerText = '';
  let deferredInstallPrompt = null;
  let activeListenMode = null;

  const $ = (id) => document.getElementById(id);

  // Toast helper
  let toastTimer = null;
  function showToast(msg, duration = 2800) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), duration);
  }

  function updateStorageBadge() {
    const badge = $('storageBadge');
    if (settings.googleClientId && settings.driveLastSync) {
      const dt = new Date(settings.driveLastSync);
      const hm = `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
      badge.textContent = `லோக்கல் + Google Drive (${hm})`;
    } else if (settings.sheetsWebhookUrl) {
      badge.textContent = 'லோக்கல் + Google Sheets இணைப்பு';
    } else {
      badge.textContent = 'லோக்கல் சேமிப்பு • பாதுகாப்பானது';
    }
  }

  function updateStorageStats() {
    const t = computeTotals(entries);
    const stats = $('storageStats');
    const syncInfo = settings.driveLastSync
      ? ` • கடைசி Drive Sync: ${new Date(settings.driveLastSync).toLocaleString('ta-IN')}`
      : '';
    if (stats) {
      stats.textContent = `மொத்தப் பதிவுகள்: ${t.count}${syncInfo}`;
    }
  }

  function renderPeoplePanel() {
    const panel = $('peoplePanel');
    const isByName = currentFilter === 'by-name';
    const isByDate = currentFilter === 'by-date';
    panel.classList.toggle('hidden', !isByName && !isByDate);
    if (!isByName && !isByDate) return;

    const listEl = $('peopleList');
    listEl.innerHTML = '';

    if (isByName) {
      const map = new Map();
      for (const e of entries) {
        const name = String(e.person || 'பெயர் இல்லை').trim();
        const key = name.toLowerCase();
        if (!map.has(key)) {
          map.set(key, { name, count: 0, given: 0, received: 0 });
        }
        const item = map.get(key);
        item.count += 1;
        if (e.type === 'received') item.received += Number(e.amount) || 0;
        else item.given += Number(e.amount) || 0;
      }

      const sorted = [...map.values()].sort((a, b) => a.name.localeCompare(b.name, 'ta'));
      $('btnAllPeople').classList.toggle('hidden', !selectedPerson);
      $('peoplePanelTitle').textContent = selectedPerson
        ? `தேர்ந்தெடுத்த பெயர்: ${selectedPerson}`
        : `பெயர்கள் (${sorted.length}):`;

      if (sorted.length === 0) {
        listEl.innerHTML = '<span class="helper-text">இன்னும் எந்தப் பெயரும் பதிவு செய்யப்படவில்லை.</span>';
        return;
      }

      for (const p of sorted) {
        const btn = document.createElement('button');
        btn.type = 'button';
        const isActive = selectedPerson.toLowerCase() === p.name.toLowerCase();
        btn.className = 'person-card' + (isActive ? ' active' : '');
        const net = p.received - p.given;
        const metaClass = net >= 0 ? 'received' : 'given';
        const metaText = net >= 0
          ? `+${formatINR(net)} (${p.count})`
          : `−${formatINR(net)} (${p.count})`;

        btn.innerHTML = `
          <span class="person-card-name">${escapeHtml(p.name)}</span>
          <span class="person-card-meta ${metaClass}">${metaText}</span>
        `;
        btn.onclick = () => {
          selectedPerson = isActive ? '' : p.name;
          render();
        };
        listEl.appendChild(btn);
      }
      return;
    }

    // By Date list
    const dmap = new Map();
    for (const e of entries) {
      const d = e.date;
      if (!dmap.has(d)) {
        dmap.set(d, { date: d, count: 0, given: 0, received: 0 });
      }
      const item = dmap.get(d);
      item.count += 1;
      if (e.type === 'received') item.received += Number(e.amount) || 0;
      else item.given += Number(e.amount) || 0;
    }

    const sortedDates = [...dmap.values()].sort((a, b) => b.date.localeCompare(a.date));
    $('btnAllPeople').classList.toggle('hidden', !selectedDate);
    $('peoplePanelTitle').textContent = selectedDate
      ? `தேர்ந்தெடுத்த தேதி: ${formatDisplayDate(selectedDate)}`
      : `தேதிகள் (${sortedDates.length}):`;

    if (sortedDates.length === 0) {
      listEl.innerHTML = '<span class="helper-text">இன்னும் எந்தத் தேதியும் பதிவு செய்யப்படவில்லை.</span>';
      return;
    }

    for (const d of sortedDates) {
      const btn = document.createElement('button');
      btn.type = 'button';
      const isActive = selectedDate === d.date;
      btn.className = 'person-card' + (isActive ? ' active' : '');
      const net = d.received - d.given;
      const metaClass = net >= 0 ? 'received' : 'given';
      const metaText = net >= 0
        ? `+${formatINR(net)} (${d.count})`
        : `−${formatINR(net)} (${d.count})`;

      btn.innerHTML = `
        <span class="person-card-name">${escapeHtml(formatDisplayDate(d.date))}</span>
        <span class="person-card-meta ${metaClass}">${metaText}</span>
      `;
      btn.onclick = () => {
        selectedDate = isActive ? '' : d.date;
        render();
      };
      listEl.appendChild(btn);
    }
  }

  function render() {
    renderPeoplePanel();

    const q = searchQuery.trim().toLowerCase();
    const filtered = entries.filter((e) => {
      if (currentFilter === 'given' && e.type !== 'given') return false;
      if (currentFilter === 'received' && e.type !== 'received') return false;
      if (currentFilter === 'by-name' && selectedPerson) {
        if (String(e.person || '').toLowerCase() !== selectedPerson.toLowerCase()) return false;
      }
      if (currentFilter === 'by-date' && selectedDate) {
        if (e.date !== selectedDate) return false;
      }
      if (q) {
        const dateDisp = formatDisplayDate(e.date).toLowerCase();
        const hay = `${e.person} ${e.date} ${dateDisp} ${e.note} ${e.amount}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const listEl = $('ledgerList');
    listEl.innerHTML = '';

    if (filtered.length === 0) {
      $('emptyState').classList.remove('hidden');
    } else {
      $('emptyState').classList.add('hidden');
      for (const entry of filtered) {
        const row = document.createElement('button');
        row.type = 'button';
        row.className = 'ledger-row' + (highlightedIds.has(entry.id) ? ' highlight' : '');
        row.setAttribute('role', 'listitem');
        row.onclick = () => openEditModal(entry.id);

        const isRec = entry.type === 'received';
        const sign = isRec ? '+' : '−';
        const tag = isRec ? 'வாங்கியது' : 'கொடுத்தது';
        const dateParts = formatDisplayDate(entry.date).split(' ');
        const year = entry.date.slice(0, 4);

        const hasNotes = Boolean(entry.note || entry.rawVoice);
        row.innerHTML = `
          <div class="ledger-date">
            ${escapeHtml(dateParts.join(' '))}
            <small>${escapeHtml(year)}</small>
          </div>
          <div class="ledger-name-wrap">
            <span class="ledger-name">${escapeHtml(entry.person)}${hasNotes ? '<span class="ledger-note-badge" title="குறிப்பு உள்ளது">📝</span>' : ''}</span>
            ${entry.note ? `<span class="ledger-note">${escapeHtml(entry.note)}</span>` : ''}
          </div>
          <div class="ledger-amount ${isRec ? 'received' : 'given'}">
            ${sign}${formatINR(entry.amount)}
            <span class="ledger-type-tag">${tag}</span>
          </div>
        `;
        listEl.appendChild(row);
      }
    }

    // Inline summary line (no sticky bottom boxes)
    const totals = computeTotals(filtered);
    $('totalReceived').textContent = '+' + formatINR(totals.received);
    $('totalGiven').textContent = '−' + formatINR(totals.given);

    const netEl = $('totalNet');
    netEl.classList.remove('positive', 'negative');
    if (totals.net >= 0) {
      netEl.classList.add('positive');
      netEl.textContent = '+' + formatINR(totals.net);
    } else {
      netEl.classList.add('negative');
      netEl.textContent = '−' + formatINR(totals.net);
    }

    $('btnClearFilter').classList.toggle('hidden', !q && !selectedPerson && !selectedDate && currentFilter === 'all' && highlightedIds.size === 0);
    updateStorageBadge();
    updateStorageStats();
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  async function persistAndSync(newEntries) {
    entries = saveEntries(newEntries);
    render();

    // Auto-sync silently to Google Drive if already authorized in this session
    if (settings.driveAutoSync && settings.googleClientId && Drive.hasValidToken()) {
      try {
        const res = await Drive.uploadToDrive(entries, settings, false);
        settings = saveSettings({ driveFileId: res.fileId, driveLastSync: res.syncedAt });
        updateStorageBadge();
        updateStorageStats();
      } catch (err) {
        console.warn('Background Drive sync skipped:', err.message);
      }
    }

    // Optional Google Sheets webhook sync
    if (settings.sheetsWebhookUrl) {
      try {
        await Drive.syncToSheetsWebhook(settings.sheetsWebhookUrl, entries, 'sync');
      } catch (err) {
        console.warn('Sheets sync warning:', err.message);
      }
    }
  }

  // Voice Add / Ask
  function beginVoice(mode) {
    if (activeListenMode) {
      stopListening();
      if (activeListenMode === mode) return;
    }

    activeListenMode = mode;
    $('answerCard').classList.add('hidden');
    $('listenBanner').classList.remove('hidden');

    if (mode === 'add') {
      $('btnVoiceAdd').classList.add('recording');
      $('btnVoiceAsk').classList.remove('recording');
      $('listenTitle').textContent = 'புதிய கணக்கு சொல்லுங்கள்...';
      $('listenTranscript').textContent = 'எ.கா: "12ஆம் தேதி ரமேஷுக்கு 15000 கொடுத்தோம்"';
    } else {
      $('btnVoiceAsk').classList.add('recording');
      $('btnVoiceAdd').classList.remove('recording');
      $('listenTitle').textContent = 'கணக்கு கேள்வி கேளுங்கள்...';
      $('listenTranscript').textContent = 'எ.கா: "12ஆம் தேதி யார் யாருக்கு பணம் கொடுத்தோம்?"';
    }

    startListening({
      lang: 'ta-IN',
      onInterim: (txt) => {
        $('listenTranscript').textContent = txt;
      },
      onResult: async (transcript) => {
        if (mode === 'add') {
          await handleVoiceAddTranscript(transcript);
        } else {
          await handleVoiceAskTranscript(transcript);
        }
      },
      onError: (msg) => {
        showToast(msg, 3500);
        if (settings.voiceReply) speakTamil(msg);
      },
      onEnd: () => {
        activeListenMode = null;
        $('listenBanner').classList.add('hidden');
        $('btnVoiceAdd').classList.remove('recording');
        $('btnVoiceAsk').classList.remove('recording');
      }
    });
  }

  async function handleVoiceAddTranscript(transcript) {
    const knownNames = [...new Set(entries.map((e) => e.person))];
    let parsed = parseEntryLocal(transcript, knownNames);

    if (settings.geminiMode !== 'local') {
      try {
        showToast('AI புரிந்து கொள்கிறது...');
        const ai = await callGemini(settings, {
          task: 'parse',
          text: transcript,
          today: todayISO(),
          knownNames
        });
        if (ai && ai.amount) {
          parsed = {
            date: ai.date || parsed.date,
            person: ai.person || parsed.person,
            type: ai.type === 'received' ? 'received' : 'given',
            amount: Number(ai.amount) || parsed.amount,
            note: ai.note || '',
            rawVoice: transcript
          };
        }
      } catch (err) {
        console.warn('Gemini parse fallback to local:', err);
      }
    }

    openConfirmCard(parsed);
  }

  function openConfirmCard(parsed) {
    confirmRawVoice = parsed.rawVoice || '';
    confirmType = parsed.type === 'received' ? 'received' : 'given';
    setConfirmTypeButtons();

    $('confirmRaw').textContent = confirmRawVoice ? `நீங்கள் சொன்னது: "${confirmRawVoice}"` : 'புதிய கணக்குப் பதிவு';
    $('confirmRaw').classList.toggle('hidden', !confirmRawVoice);
    $('confirmDate').value = parsed.date || todayISO();
    $('confirmPerson').value = parsed.person || '';
    $('confirmAmount').value = parsed.amount ? String(parsed.amount) : '';
    $('confirmNote').value = parsed.note || '';

    $('confirmCard').classList.remove('hidden');
    $('confirmCard').scrollIntoView({ behavior: 'smooth', block: 'center' });

    if (settings.voiceReply && parsed.amount > 0 && parsed.person) {
      const actionWord = confirmType === 'received' ? 'வாங்கியது' : 'கொடுத்தது';
      speakTamil(`${formatDisplayDate(parsed.date)}, ${parsed.person}, ${parsed.amount} ரூபாய் ${actionWord}. சேமிக்கலாமா?`);
    }
  }

  function setConfirmTypeButtons() {
    $('confirmTypeGiven').classList.toggle('active', confirmType === 'given');
    $('confirmTypeReceived').classList.toggle('active', confirmType === 'received');
  }

  async function saveConfirmedEntry() {
    const person = $('confirmPerson').value.trim();
    const amount = Number($('confirmAmount').value);
    const date = $('confirmDate').value || todayISO();
    const note = $('confirmNote').value.trim();

    if (!person) {
      showToast('தயவுசெய்து பெயர் உள்ளிடவும்.');
      $('confirmPerson').focus();
      return;
    }
    if (!amount || amount <= 0) {
      showToast('தயவுசெய்து சரியான தொகை உள்ளிடவும்.');
      $('confirmAmount').focus();
      return;
    }

    const newEntry = {
      id: generateId(),
      date,
      person,
      type: confirmType,
      amount,
      note,
      rawVoice: confirmRawVoice,
      updatedAt: new Date().toISOString()
    };

    $('confirmCard').classList.add('hidden');
    highlightedIds = new Set([newEntry.id]);
    await persistAndSync([newEntry, ...entries]);

    const verb = confirmType === 'received' ? 'வாங்கியது' : 'கொடுத்தது';
    const doneMsg = `${person} ${formatINR(amount)} ${verb} — சேமிக்கப்பட்டது!`;
    showToast(doneMsg);
    if (settings.voiceReply) {
      speakTamil(`${person}, ${amount} ரூபாய் ${verb}, சேமிக்கப்பட்டது.`);
    }
  }

  async function handleVoiceAskTranscript(question) {
    let result = answerQuestionLocal(question, entries);

    if (settings.geminiMode !== 'local') {
      try {
        showToast('AI கணக்கைப் பார்க்கிறது...');
        const ai = await callGemini(settings, {
          task: 'ask',
          question,
          today: todayISO(),
          entries
        });
        if (ai && ai.answer) {
          result = {
            answer: ai.answer,
            matchedIds: Array.isArray(ai.matchedIds) ? ai.matchedIds : []
          };
        }
      } catch (err) {
        console.warn('Gemini ask fallback to local:', err);
      }
    }

    lastAnswerText = result.answer;
    highlightedIds = new Set(result.matchedIds || []);
    $('answerQuestion').textContent = `நீங்கள் கேட்டது: "${question}"`;
    $('answerText').textContent = result.answer;
    $('answerCard').classList.remove('hidden');
    $('answerCard').scrollIntoView({ behavior: 'smooth', block: 'center' });
    render();

    if (settings.voiceReply) {
      speakTamil(result.answer);
    }
  }

  // Edit Modal
  function openEditModal(id) {
    const entry = entries.find((e) => e.id === id);
    if (!entry) return;
    editId = id;
    editType = entry.type;
    $('editTypeGiven').classList.toggle('active', editType === 'given');
    $('editTypeReceived').classList.toggle('active', editType === 'received');
    $('editDate').value = entry.date;
    $('editPerson').value = entry.person;
    $('editAmount').value = entry.amount;
    $('editNote').value = entry.note || '';
    const hasRaw = Boolean(entry.rawVoice && entry.rawVoice.trim());
    $('editRawVoiceBox').classList.toggle('hidden', !hasRaw);
    $('editRawVoiceText').textContent = hasRaw ? entry.rawVoice : '';
    $('editModal').classList.remove('hidden');
  }

  async function saveEdit() {
    if (!editId) return;
    const person = $('editPerson').value.trim();
    const amount = Number($('editAmount').value);
    if (!person || !amount || amount <= 0) {
      showToast('பெயர் மற்றும் சரியான தொகை தேவை.');
      return;
    }
    const updated = entries.map((e) =>
      e.id === editId
        ? {
            ...e,
            date: $('editDate').value || e.date,
            person,
            type: editType,
            amount,
            note: $('editNote').value.trim(),
            updatedAt: new Date().toISOString()
          }
        : e
    );
    $('editModal').classList.add('hidden');
    await persistAndSync(updated);
    showToast('பதிவு மாற்றப்பட்டது!');
  }

  async function deleteEdit() {
    if (!editId) return;
    if (!confirm('இந்தப் பதிவை நிரந்தரமாக நீக்கலாமா?')) return;
    const updated = entries.filter((e) => e.id !== editId);
    $('editModal').classList.add('hidden');
    await persistAndSync(updated);
    showToast('பதிவு நீக்கப்பட்டது.');
  }

  // Settings Modal
  function syncGeminiFieldVisibility() {
    const mode = $('geminiMode').value;
    $('proxyUrlWrap').classList.toggle('hidden', mode !== 'proxy');
    $('apiKeyWrap').classList.toggle('hidden', mode !== 'direct');
  }

  function openSettings() {
    $('toggleVoiceReply').checked = Boolean(settings.voiceReply);
    $('geminiMode').value = settings.geminiMode || 'local';
    $('geminiProxyUrl').value = settings.geminiProxyUrl || '/api/gemini';
    $('geminiApiKey').value = settings.geminiApiKey || '';
    $('googleClientId').value = settings.googleClientId || '';
    $('toggleDriveAuto').checked = settings.driveAutoSync !== false;
    $('sheetsWebhookUrl').value = settings.sheetsWebhookUrl || '';
    syncGeminiFieldVisibility();
    updateStorageStats();
    $('settingsModal').classList.remove('hidden');
  }

  function saveSettingsFromUI() {
    settings = saveSettings({
      voiceReply: $('toggleVoiceReply').checked,
      geminiMode: $('geminiMode').value,
      geminiProxyUrl: $('geminiProxyUrl').value.trim() || '/api/gemini',
      geminiApiKey: $('geminiApiKey').value.trim(),
      googleClientId: $('googleClientId').value.trim(),
      driveAutoSync: $('toggleDriveAuto').checked,
      sheetsWebhookUrl: $('sheetsWebhookUrl').value.trim()
    });
    updateStorageBadge();
    showToast('அமைப்புகள் சேமிக்கப்பட்டன!');
  }

  // Backup Download Helpers
  function downloadTextFile(content, filename, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  // Wire all DOM events
  function bindEvents() {
    $('btnVoiceAdd').onclick = () => beginVoice('add');
    $('btnVoiceAsk').onclick = () => beginVoice('ask');
    $('btnStopListen').onclick = () => stopListening();

    $('btnManualAdd').onclick = () => {
      openConfirmCard({
        date: todayISO(),
        person: '',
        type: 'given',
        amount: 0,
        note: '',
        rawVoice: ''
      });
      $('confirmPerson').focus();
    };

    $('confirmTypeGiven').onclick = () => {
      confirmType = 'given';
      setConfirmTypeButtons();
    };
    $('confirmTypeReceived').onclick = () => {
      confirmType = 'received';
      setConfirmTypeButtons();
    };
    $('btnConfirmSave').onclick = saveConfirmedEntry;
    $('btnConfirmCancel').onclick = () => $('confirmCard').classList.add('hidden');

    $('btnRepeatAnswer').onclick = () => {
      if (lastAnswerText) speakTamil(lastAnswerText);
    };
    $('btnCloseAnswer').onclick = () => {
      $('answerCard').classList.add('hidden');
      highlightedIds.clear();
      render();
    };

    // Filter chips
    document.querySelectorAll('.chip').forEach((chip) => {
      chip.onclick = () => {
        document.querySelectorAll('.chip').forEach((c) => c.classList.remove('active'));
        chip.classList.add('active');
        currentFilter = chip.dataset.filter;
        if (currentFilter !== 'by-name') selectedPerson = '';
        if (currentFilter !== 'by-date') selectedDate = '';
        render();
      };
    });

    $('btnAllPeople').onclick = () => {
      selectedPerson = '';
      selectedDate = '';
      render();
    };

    $('searchInput').oninput = (e) => {
      searchQuery = e.target.value;
      render();
    };

    $('btnClearFilter').onclick = () => {
      searchQuery = '';
      currentFilter = 'all';
      selectedPerson = '';
      selectedDate = '';
      highlightedIds.clear();
      $('searchInput').value = '';
      document.querySelectorAll('.chip').forEach((c) => c.classList.toggle('active', c.dataset.filter === 'all'));
      render();
    };

    // Settings
    $('btnSettings').onclick = openSettings;
    $('btnCloseSettings').onclick = () => $('settingsModal').classList.add('hidden');
    $('geminiMode').onchange = syncGeminiFieldVisibility;
    $('btnSaveSettings').onclick = saveSettingsFromUI;
    $('btnSaveDriveSettings').onclick = saveSettingsFromUI;
    $('btnTestVoice').onclick = () => speakTamil('வணக்கம்! குரல் கணக்கு தயாராக உள்ளது.');

    // Google Drive Quick Share (works immediately on Android with ZERO setup!)
    $('btnShareDrive').onclick = async () => {
      try {
        const res = await Drive.shareFileToAndroidDrive(entries);
        showToast(res.shared ? 'Google Drive-ஐத் தேர்வு செய்து சேமிக்கவும்!' : 'Backup கோப்பு Download ஆனது.');
      } catch (err) {
        if (err.name !== 'AbortError') showToast('பகிர்வில் பிழை: ' + err.message);
      }
    };

    // Google Drive OAuth Direct Sync
    $('btnDriveUpload').onclick = async () => {
      saveSettingsFromUI();
      if (!settings.googleClientId) {
        showToast('முதலில் Google OAuth Client ID உள்ளிடவும் அல்லது "Drive-க்கு அனுப்பு" பட்டனைப் பயன்படுத்தவும்.', 4000);
        return;
      }
      try {
        showToast('Google Drive-இல் சேமிக்கிறது...');
        const res = await Drive.uploadToDrive(entries, settings, true);
        settings = saveSettings({ driveFileId: res.fileId, driveLastSync: res.syncedAt });
        updateStorageBadge();
        updateStorageStats();
        showToast('✔ Google Drive-இல் சேமிக்கப்பட்டது!');
        if (settings.voiceReply) speakTamil('கூகுள் டிரைவில் சேமிக்கப்பட்டது.');
      } catch (err) {
        showToast('Drive பிழை: ' + err.message, 4500);
      }
    };

    $('btnDriveRestore').onclick = async () => {
      saveSettingsFromUI();
      if (!settings.googleClientId) {
        showToast('முதலில் Google OAuth Client ID உள்ளிடவும்.', 3500);
        return;
      }
      try {
        showToast('Google Drive-இலிருந்து மீட்டெடுக்கிறது...');
        const res = await Drive.restoreFromDrive(settings);
        if (!confirm(`Drive-இல் ${res.entries.length} பதிவுகள் உள்ளன. இதை இப்போது ஏற்றலாமா?`)) return;
        entries = saveEntries(res.entries);
        settings = saveSettings({ driveFileId: res.fileId, driveLastSync: res.syncedAt });
        render();
        showToast(`✔ ${entries.length} பதிவுகள் மீட்டெடுக்கப்பட்டன!`);
      } catch (err) {
        showToast('Drive பிழை: ' + err.message, 4500);
      }
    };

    $('btnSheetsSync').onclick = async () => {
      saveSettingsFromUI();
      if (!settings.sheetsWebhookUrl) {
        showToast('Google Apps Script Web App URL உள்ளிடவும்.', 3500);
        return;
      }
      try {
        showToast('Google Sheets-இல் சேமிக்கிறது...');
        await Drive.syncToSheetsWebhook(settings.sheetsWebhookUrl, entries, 'sync');
        showToast('✔ Google Sheets புதுப்பிக்கப்பட்டது!');
      } catch (err) {
        showToast('Sheets பிழை: ' + err.message, 4000);
      }
    };

    // JSON / CSV local backup
    $('btnExportJson').onclick = () => {
      const json = JSON.stringify(buildBackupPayload(entries), null, 2);
      downloadTextFile(json, `kural-kanakku-${todayISO()}.json`, 'application/json');
      showToast('Backup (JSON) சேமிக்கப்பட்டது!');
    };

    $('btnExportCsv').onclick = () => {
      downloadTextFile(toCsv(entries), `kural-kanakku-${todayISO()}.csv`, 'text/csv;charset=utf-8');
      showToast('Excel (CSV) பதிவிறக்கப்பட்டது!');
    };

    $('importJsonInput').onchange = async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const text = await file.text();
        const imported = parseBackupJson(text);
        if (confirm(`${imported.length} பதிவுகள் கிடைத்தன. தற்போதைய கணக்கை மாற்றலாமா?`)) {
          await persistAndSync(imported);
          showToast('Backup திரும்பப் பெறப்பட்டது!');
        }
      } catch (err) {
        showToast('Backup கோப்பு பிழை: ' + err.message);
      }
      e.target.value = '';
    };

    // Sample & Clear
    $('btnLoadSample').onclick = async () => {
      const samples = getSampleEntries();
      await persistAndSync([...samples, ...entries]);
      $('settingsModal').classList.add('hidden');
      showToast('மாதிரி கணக்குகள் சேர்க்கப்பட்டன!');
    };

    $('btnClearAll').onclick = async () => {
      if (!confirm('நிச்சயமாக அனைத்துப் பதிவுகளையும் அழிக்கலாமா? முதலில் Backup எடுத்துக் கொள்ளுங்கள்!')) return;
      highlightedIds.clear();
      await persistAndSync([]);
      $('settingsModal').classList.add('hidden');
      showToast('அனைத்துப் பதிவுகளும் அழிக்கப்பட்டன.');
    };

    // Edit Modal
    $('btnCloseEdit').onclick = () => $('editModal').classList.add('hidden');
    $('editTypeGiven').onclick = () => {
      editType = 'given';
      $('editTypeGiven').classList.add('active');
      $('editTypeReceived').classList.remove('active');
    };
    $('editTypeReceived').onclick = () => {
      editType = 'received';
      $('editTypeReceived').classList.add('active');
      $('editTypeGiven').classList.remove('active');
    };
    $('btnEditSave').onclick = saveEdit;
    $('btnEditDelete').onclick = deleteEdit;

    // Close modals on backdrop tap
    document.querySelectorAll('.modal-backdrop').forEach((bd) => {
      bd.addEventListener('click', (e) => {
        if (e.target === bd) bd.classList.add('hidden');
      });
    });

    // Install PWA prompt on Android Chrome
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      $('btnInstallApp').classList.remove('hidden');
      $('btnInstallApp').onclick = async () => {
        if (!deferredInstallPrompt) return;
        deferredInstallPrompt.prompt();
        await deferredInstallPrompt.userChoice;
        deferredInstallPrompt = null;
        $('btnInstallApp').classList.add('hidden');
      };
    });
  }

  // Register Service Worker for offline use
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch((err) => {
        console.warn('SW register failed:', err);
      });
    });
  }

  bindEvents();
  render();
})();
