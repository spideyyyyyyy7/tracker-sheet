/* Google Drive OAuth Backup/Sync + Android Share to Drive + Optional Google Sheets Webhook */
(function (global) {
  const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
  const DRIVE_FILENAME = 'kural-kanakku-ledger.json';

  let tokenClient = null;
  let accessToken = null;
  let tokenExpiresAt = 0;
  let gisLoadingPromise = null;

  function loadGisScript() {
    if (global.google && global.google.accounts && global.google.accounts.oauth2) {
      return Promise.resolve();
    }
    if (gisLoadingPromise) return gisLoadingPromise;

    gisLoadingPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.onload = () => resolve();
      script.onerror = () => {
        gisLoadingPromise = null;
        reject(new Error('Google Sign-In script ஏற்ற முடியவில்லை. இணையத்தைச் சரிபார்க்கவும்.'));
      };
      document.head.appendChild(script);
    });
    return gisLoadingPromise;
  }

  function hasValidToken() {
    return Boolean(accessToken && Date.now() < tokenExpiresAt - 30000);
  }

  async function requestAccessToken(clientId, prompt = 'consent') {
    const cleanId = String(clientId || '').trim();
    if (!cleanId) {
      throw new Error('Google OAuth Client ID உள்ளிடவும்.');
    }
    await loadGisScript();

    return new Promise((resolve, reject) => {
      tokenClient = global.google.accounts.oauth2.initTokenClient({
        client_id: cleanId,
        scope: DRIVE_SCOPE,
        callback: (resp) => {
          if (resp.error) {
            reject(new Error(resp.error_description || resp.error));
            return;
          }
          accessToken = resp.access_token;
          tokenExpiresAt = Date.now() + (Number(resp.expires_in) || 3500) * 1000;
          resolve(accessToken);
        }
      });
      tokenClient.requestAccessToken({ prompt });
    });
  }

  async function ensureToken(clientId, interactive = false) {
    if (hasValidToken()) return accessToken;
    if (!interactive) {
      throw new Error('DRIVE_AUTH_REQUIRED');
    }
    return requestAccessToken(clientId, '');
  }

  async function findBackupFile(token) {
    const q = encodeURIComponent(`name='${DRIVE_FILENAME}' and trashed=false`);
    const url = `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,modifiedTime)&pageSize=5`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!res.ok) {
      throw new Error('Drive கோப்பைத் தேட முடியவில்லை (' + res.status + ')');
    }
    const data = await res.json();
    return data.files && data.files[0] ? data.files[0] : null;
  }

  async function uploadToDrive(entries, settings, interactive = true) {
    const token = await ensureToken(settings.googleClientId, interactive);
    let fileId = settings.driveFileId;

    if (!fileId) {
      const existing = await findBackupFile(token);
      if (existing) fileId = existing.id;
    }

    const payload = JSON.stringify(global.LedgerStorage.buildBackupPayload(entries), null, 2);
    const metadata = fileId
      ? { name: DRIVE_FILENAME }
      : { name: DRIVE_FILENAME, mimeType: 'application/json' };

    const boundary = 'kural_kanakku_boundary_' + Date.now();
    const body = [
      `--${boundary}`,
      'Content-Type: application/json; charset=UTF-8',
      '',
      JSON.stringify(metadata),
      `--${boundary}`,
      'Content-Type: application/json; charset=UTF-8',
      '',
      payload,
      `--${boundary}--`
    ].join('\r\n');

    const url = fileId
      ? `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(fileId)}?uploadType=multipart&fields=id,modifiedTime`
      : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,modifiedTime';

    const res = await fetch(url, {
      method: fileId ? 'PATCH' : 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': `multipart/related; boundary=${boundary}`
      },
      body
    });

    if (!res.ok) {
      if (res.status === 404 && fileId) {
        // File was deleted on Drive; retry creating a new one
        const nextSettings = { ...settings, driveFileId: '' };
        return uploadToDrive(entries, nextSettings, interactive);
      }
      throw new Error('Drive-இல் சேமிக்க முடியவில்லை (' + res.status + ')');
    }

    const info = await res.json();
    return {
      fileId: info.id,
      syncedAt: info.modifiedTime || new Date().toISOString()
    };
  }

  async function restoreFromDrive(settings) {
    const token = await ensureToken(settings.googleClientId, true);
    let fileId = settings.driveFileId;

    if (!fileId) {
      const existing = await findBackupFile(token);
      if (!existing) {
        throw new Error('உங்கள் Google Drive-இல் பழைய கணக்கு Backup இல்லை.');
      }
      fileId = existing.id;
    }

    const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` }
    });

    if (!res.ok) {
      throw new Error('Drive-இலிருந்து படிக்க முடியவில்லை (' + res.status + ')');
    }

    const text = await res.text();
    const entries = global.LedgerStorage.parseBackupJson(text);
    return {
      entries,
      fileId,
      syncedAt: new Date().toISOString()
    };
  }

  async function shareFileToAndroidDrive(entries) {
    const payload = JSON.stringify(global.LedgerStorage.buildBackupPayload(entries), null, 2);
    const dateTag = global.LedgerStorage.todayISO();
    const fileName = `kural-kanakku-${dateTag}.json`;
    const blob = new Blob([payload], { type: 'application/json' });

    if (navigator.canShare && typeof File !== 'undefined') {
      const file = new File([blob], fileName, { type: 'application/json' });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: 'குரல் கணக்கு Backup',
          text: `கணக்கு Backup (${dateTag}) — Google Drive-இல் சேமிக்கவும்`,
          files: [file]
        });
        return { shared: true };
      }
    }

    // Fallback to direct download
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    return { shared: false };
  }

  // Optional Google Apps Script Web App webhook to append/sync into Google Sheets on Drive
  async function syncToSheetsWebhook(webhookUrl, entries, action = 'sync') {
    const cleanUrl = String(webhookUrl || '').trim();
    if (!cleanUrl) return { ok: false, skipped: true };
    const body = JSON.stringify({
      action,
      updatedAt: new Date().toISOString(),
      entries
    });
    // Use text/plain to avoid CORS preflight failures on Google Apps Script Web Apps
    const res = await fetch(cleanUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body
    });
    if (!res.ok) {
      throw new Error('Google Sheets sync தோல்வி (' + res.status + ')');
    }
    return { ok: true };
  }

  global.DriveSync = {
    DRIVE_FILENAME,
    hasValidToken,
    requestAccessToken,
    uploadToDrive,
    restoreFromDrive,
    shareFileToAndroidDrive,
    syncToSheetsWebhook
  };
})(window);
