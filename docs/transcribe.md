# Japanese Live-Practice Transcriber Setup

The `/[locale]/transcribe` page provides an iPhone-friendly Japanese live-practice transcriber using on-device Silero VAD (`v5`) + single-pass Gemini transcription, spaced Hepburn romaji, and English translation.

## Environment Variables

Add these variables to `.env.local` (and Vercel project settings):

| Variable | Required | Description |
| --- | --- | --- |
| `GEMINI_API_KEY_PAID` | Yes (or `FREE`) | Primary Gemini API key tried first on `/api/transcribe`. |
| `GEMINI_API_KEY_FREE` | Recommended | Fallback Gemini API key used automatically if `GEMINI_API_KEY_PAID` returns `402`, `429`, or a billing/quota `403`. |
| `GEMINI_TRANSCRIBE_MODEL` | No | Overrides the default `gemini-3.1-flash-lite` model ID. |
| `GOOGLE_APPS_SCRIPT_WEBHOOK_URL` | For Google Doc export | Deployed Google Apps Script Web App URL. |
| `GOOGLE_APPS_SCRIPT_SECRET` | Recommended | Shared secret sent in the JSON body (`payload.secret`) to `GOOGLE_APPS_SCRIPT_WEBHOOK_URL`. |

Supabase Auth + TOTP MFA (`aal2`) must also be configured (same credentials as `/blog/editor`).

## Static VAD / ONNX Assets

Production builds use Next.js 16 Turbopack, so static runtime files are copied into `public/vad/` (gitignored) by `scripts/copy-vad-assets.mjs` via `postinstall` and `prebuild`:

- `silero_vad_v5.onnx`
- `vad.worklet.bundle.min.js`
- `ort-wasm-simd-threaded.mjs`
- `ort-wasm-simd-threaded.wasm`

Single-threaded WASM (`ort.env.wasm.numThreads = 1`) is forced so iOS Safari runs without `COOP`/`COEP` headers.

## Google Apps Script (`doPost(e)`) Setup

1. Open [script.google.com](https://script.google.com/) and create a new project.
2. In **Project Settings → Script Properties**, add `WEBHOOK_SECRET` matching `GOOGLE_APPS_SCRIPT_SECRET`.
3. Paste the following `doPost(e)` handler:

```javascript
function doPost(e) {
  try {
    var payload = JSON.parse(e.postData.contents || '{}');
    var expectedSecret =
      PropertiesService.getScriptProperties().getProperty('WEBHOOK_SECRET');

    if (expectedSecret && payload.secret !== expectedSecret) {
      return jsonResponse({ ok: false, error: 'Unauthorized' });
    }

    var lines = Array.isArray(payload.lines) ? payload.lines : [];
    if (lines.length === 0) {
      return jsonResponse({ ok: false, error: 'No lines provided' });
    }

    var appended = false;
    var doc;
    if (payload.docId) {
      doc = DocumentApp.openById(payload.docId);
      appended = true;
    } else {
      var title = payload.sessionTitle || 'Japanese Practice Session';
      doc = DocumentApp.create(title);
      doc.getBody().appendParagraph('Created: ' + (payload.createdAt || ''));

      var folderName = payload.folderName || 'Transcriptions';
      var folders = DriveApp.getFoldersByName(folderName);
      var folder = folders.hasNext()
        ? folders.next()
        : DriveApp.createFolder(folderName);
      DriveApp.getFileById(doc.getId()).moveTo(folder);
    }

    var body = doc.getBody();
    lines.forEach(function (line) {
      body.appendParagraph('');
      if (line.japanese) {
        body.appendParagraph(line.japanese).setBold(true);
      }
      if (line.romaji) {
        body.appendParagraph(line.romaji).setItalic(true);
      }
      if (line.english) {
        body.appendParagraph(line.english);
      }
    });

    doc.saveAndClose();

    return jsonResponse({
      ok: true,
      docId: doc.getId(),
      docUrl: doc.getUrl(),
      appended: appended,
    });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) });
  }
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}
```

4. Click **Deploy → New deployment → Web app**:
   - **Execute as:** `Me`
   - **Who has access:** `Anyone`
5. Copy the Web App URL into `GOOGLE_APPS_SCRIPT_WEBHOOK_URL`.

## iPhone Home Screen Setup

1. Open `/en/transcribe` (or `/jp/transcribe`) in **Safari** on iPhone and sign in with your Supabase email, password, and 2FA code.
2. Tap the **Share** button in Safari and select **Add to Home Screen**.
3. The scoped web manifest launches directly into `/[locale]/transcribe` in standalone mode with `black-translucent` status bar styling.
