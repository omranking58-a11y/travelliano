# ترافليانو — منصة تشغيل الكوفيهات (النسخة المستقلة)

- الصفحة تعمل من GitHub Pages، والبيانات والدخول من Firebase (Firestore + Authentication).
- `config.js`: إعدادات مشروع Firebase (ليست سرية؛ الحماية في `firestore.rules`).
- `firestore.rules`: قواعد الحماية؛ انسخها إلى Firebase ← Firestore Database ← Rules ← Publish.
- `index.html` و `i18n.js`: التطبيق والترجمات. `manifest.webmanifest` و `sw.js` والأيقونات: تثبيت التطبيق على الجوال.

تنبيه: لا ترفع ملف البيانات (travelliano-data.json) إلى هذا المستودع أبداً، فالمستودع عام.

للتحديث: ارفع النسخة الجديدة من `index.html` (أو أي ملف تغيّر) فوق القديمة، وتظهر للجميع خلال دقيقة أو دقيقتين.
