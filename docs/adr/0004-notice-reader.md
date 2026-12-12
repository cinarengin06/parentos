# Sprint 2 — Import and exam review

Parents need to reuse notices without retyping a screenshot or confusing
a WhatsApp timestamp with an exam deadline. A parent imports a PDF or
screenshot from Files, checks the extracted text, edits proposed dates and
categories, then confirms tasks. Existing records retain their category.

Keep original files on the device. Expo DocumentPicker creates a cache copy,
removed after reading where possible. Restrict the reader to local cache
paths. Use PDFKit text or Apple Vision on iOS and PdfRenderer plus bundled
Latin ML Kit recognition on Android. Support PNG/JPEG and unencrypted PDFs
up to 6 pages and 10 MiB. Do not silently truncate long imports.
Only confirmed text reaches Supabase. This build accepts pasted chat messages,
without reading WhatsApp or uploading documents. There is no cloud LLM.
The initial summary is calculated in-app using Turkey time and counts today
through day six for upcoming exams. No scheduled notifications are sent.

Measure time to confirm, corrected exam dates, category corrections and
unreadable pages in a synthetic pilot. Release gate: verify native builds,
cancel and invalid input, rotated screenshots, scanned and text PDFs,
Turkish characters, cache cleanup and membership isolation. Check that
chat sender times do not become deadlines and completed exams disappear
from the summary. OCR and keyword matches may be inaccurate. A parent
must check all tasks before saving.
