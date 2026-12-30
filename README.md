# Tracker Sheet — குரல் கணக்கு (Tamil Voice Ledger PWA)

முதியோருக்கு எளிமையான, பெரிய மற்றும் தடிமனான எழுத்துக்களுடன் கூடிய **Android குரல் வழி கணக்குப் புத்தகம் (Offline PWA)**.

## சிறப்பு அம்சங்கள்
- **தனிப்பட்ட Local Storage (Offline First):** எந்த cloud கட்டணமும் இல்லாமல் டேட்டா முழுவதும் போனுக்குள்ளேயே பாதுகாப்பாக இருக்கும்.
- **Google Drive இணைப்பு (3 எளிய வழிகள்):**
  1. **1-Tap Share to Drive:** Android-இல் எந்த setup-உம் இல்லாமல் `Drive-க்கு அனுப்பு` பட்டன் மூலம் நேரடியாக Google Drive-இல் சேமிக்கலாம்.
  2. **OAuth Auto-Sync (`kural-kanakku-ledger.json`):** Google OAuth Client ID கொடுத்தால் அவர்களின் சொந்த Google Drive-இல் தானாகவே Backup & Restore ஆகும் (`drive.file` safe scope மட்டுமே).
  3. **Google Sheets (Apps Script):** [apps-script-sheets.gs](./apps-script-sheets.gs) code-ஐ ஒரு Google Sheet-இல் paste செய்தால் எல்லா வரவு-செலவுகளும் Excel போல Drive Sheet-இல் வரிசையாக தானாகவே புதுப்பிக்கப்படும்!
- **தமிழ் குரல் பதிவு (`பதிவு செய்`):** *"12ஆம் தேதி ரமேஷுக்கு 15000 கொடுத்தோம்"*, *"நேத்து கார்த்திக் கிட்ட இருந்து 50000 வாங்கினோம்"* போன்றவற்றைப் புரிந்து `Date | Name | +/- Amount` எனப் பிரித்து உறுதிப்படுத்திக் காட்டும்.
- **தமிழ் குரல் தேடல் & பதில் (`கணக்கு கேள்`):** *"12ஆம் தேதி யார் யாருக்கு பணம் கொடுத்தோம்?"*, *"ரமேஷ் மொத்த கணக்கு என்ன?"* எனக் கேட்டால் தமிழிலேயே திருப்பிப் பேசிக் காட்டும்!
- **ஒரே வரிசை Table + தானியங்கி Total:** கீழே எப்போதும் **+ வாங்கியது**, **− கொடுத்தது**, **நிகர இருப்பு** தானாகக் கணக்கிடப்படும்.
- **விருப்பம் — Gemini AI இணைப்பு:** இன்னும் துல்லியமான தமிழ்/Tanglish புரிதலுக்கு `api/gemini.js` (Vercel) அல்லது Settings-இல் API Key தரலாம்.

---

## GitHub-இல் Upload செய்து Android-இல் நிறுவுவது எப்படி?

### 1. GitHub-இல் Push செய்
```bash
git init
git add .
git commit -m "Initial Tamil Voice Ledger PWA"
git branch -M main
git remote add origin https://github.com/<USERNAME>/<REPO_NAME>.git
git push -u origin main
```

### 2. Free HTTPS Hosting (எதுவும் ஒன்று தேர்வு செய்க)
- **GitHub Pages (மிக எளிது):**
  - GitHub repo → **Settings → Pages → Branch: `main` / `/root` → Save**.
  - சில நிமிடங்களில் `https://<USERNAME>.github.io/<REPO_NAME>/` என்ற link கிடைக்கும்.
- **Vercel (Gemini API Key பாதுகாப்பாக வைக்க வேண்டுமென்றால்):**
  - Repo-வை Vercel-இல் Import செய்யவும்.
  - Environment Variable-இல் `GEMINI_API_KEY` சேர்க்கவும்.
  - App Settings → Gemini Mode → **Backend Proxy URL (`/api/gemini`)** தேர்வு செய்யவும்.

### 3. Android போனில் App போல சேர்க்க
1. மேலே கிடைத்த HTTPS link-ஐ **Android Chrome**-இல் திறக்கவும்.
2. மேலே **⋮** மெனு → **"Add to Home screen"** (அல்லது App உள்ளே உள்ள **"முகப்புத் திரையில் சேர்"** பட்டன்) தட்டவும்.
3. இப்போது Play Store தேவையில்லாமல் **App Icon** போல முகப்புத் திரையில் வந்துவிடும்!

---

## Google Drive Auto-Sync (OAuth) அமைப்பது எப்படி?
1. [Google Cloud Console](https://console.cloud.google.com/) திறந்து ஒரு புதிய project உருவாக்கவும்.
2. **APIs & Services → Library** → **Google Drive API**-ஐ Enable செய்யவும்.
3. **OAuth consent screen** (External) அமைத்து, அவர்களின் Gmail-ஐ Test user-ஆகச் சேர்க்கவும்.
4. **Credentials → Create Credentials → OAuth client ID (Web application)** உருவாக்கவும்.
5. **Authorized JavaScript origins** பகுதியில் உங்கள் app URL-ஐ சேர்க்கவும் (எ.கா: `https://<USERNAME>.github.io`).
6. கிடைக்கும் **Client ID**-ஐ App Settings → **Google OAuth Client ID** பகுதியில் paste செய்து சேமிக்கவும்.

## Google Sheets (Drive) நேரடி Sync அமைப்பது எப்படி?
1. அவர்களின் Google Drive-இல் புதிய **Google Sheet** திறக்கவும்.
2. **Extensions → Apps Script** திறந்து, இந்தப் ப்ராஜெக்ட்டில் உள்ள `apps-script-sheets.gs` code-ஐ paste செய்து Save செய்யவும்.
3. **Deploy → New deployment → Web app** (*Execute as: Me*, *Who has access: Anyone*).
4. கிடைக்கும் URL-ஐ App Settings → **Google Apps Script URL** பகுதியில் paste செய்யவும்.
