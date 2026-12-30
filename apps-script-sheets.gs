/**
 * Google Apps Script — Paste this inside a new Google Sheet on their Google Drive
 * Steps:
 * 1. Open Google Drive -> New -> Google Sheets (name it "Kural Kanakku")
 * 2. Menu: Extensions -> Apps Script
 * 3. Delete existing code, paste this file, and Save
 * 4. Click Deploy -> New deployment -> Web app
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 5. Copy the Web App URL and paste it in the App Settings -> Google Apps Script URL
 */

function doPost(e) {
  try {
    var data = JSON.parse(e.postData.contents);
    var entries = data.entries || [];
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
    sheet.clearContents();

    var rows = [
      ['தேதி (Date)', 'பெயர் (Name)', 'வகை (Type)', 'தொகை (+ / -)', 'கொடுத்தது (-)', 'வாங்கியது (+)', 'குறிப்பு (Note)', 'ID']
    ];

    var totalGiven = 0;
    var totalReceived = 0;

    for (var i = 0; i < entries.length; i++) {
      var item = entries[i];
      var isRec = item.type === 'received';
      var amt = Number(item.amount) || 0;
      if (isRec) totalReceived += amt;
      else totalGiven += amt;

      rows.push([
        item.date || '',
        item.person || '',
        isRec ? 'வாங்கியது (+)' : 'கொடுத்தது (-)',
        isRec ? amt : -amt,
        isRec ? '' : amt,
        isRec ? amt : '',
        item.note || '',
        item.id || ''
      ]);
    }

    rows.push(['', 'மொத்தம் (TOTAL)', '', totalReceived - totalGiven, totalGiven, totalReceived, '', '']);

    sheet.getRange(1, 1, rows.length, rows[0].length).setValues(rows);
    sheet.getRange(1, 1, 1, rows[0].length).setFontWeight('bold');
    sheet.getRange(rows.length, 1, 1, rows[0].length).setFontWeight('bold');

    return ContentService
      .createTextOutput(JSON.stringify({ ok: true, count: entries.length }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, error: err.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}
