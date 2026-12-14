# מענה אוטומטי בוואטסאפ עם Claude

הפונקציה `netlify/functions/whatsapp-webhook.js` מקבלת כל הודעה שנכנסת למספר הוואטסאפ של העסק,
שולחת אותה ל-Claude יחד עם רשימת המוצרים והמחירים מהאתר, ומחזירה ללקוח תשובה אוטומטית.
היא זוכרת את 20 ההודעות האחרונות בכל שיחה, כך שאפשר לנהל שיחה רציפה.

כתובת ה-Webhook אחרי הפריסה:
`https://elad-3d.netlify.app/.netlify/functions/whatsapp-webhook`

## שלב 1 — מפתח Claude
1. נכנסים ל-https://platform.claude.com ויוצרים API Key.
2. שומרים אותו בצד לשלב 3 (`ANTHROPIC_API_KEY`).

## שלב 2 — WhatsApp Cloud API ב-Meta
1. נכנסים ל-https://developers.facebook.com ← My Apps ← Create App ← סוג **Business**.
2. מוסיפים לאפליקציה את המוצר **WhatsApp**.
3. ב-WhatsApp ← API Setup מחברים את מספר הטלפון של העסק ומעתיקים את **Phone number ID**.
   (מספר שמחובר ל-API לא יכול לשמש במקביל באפליקציית וואטסאפ הרגילה — אלא אם משתמשים באפליקציית WhatsApp Business עם "coexistence". אפשר גם להתחיל עם מספר הבדיקה ש-Meta נותנת.)
4. יוצרים **טוקן קבוע**: Business Settings ← System users ← יוצרים משתמש מערכת ← Generate token
   עם ההרשאות `whatsapp_business_messaging` ו-`whatsapp_business_management`.
5. ב-App settings ← Basic מעתיקים את **App secret**.

## שלב 3 — משתני סביבה ב-Netlify
Site configuration ← Environment variables ← מוסיפים:

| משתנה | ערך |
|---|---|
| `ANTHROPIC_API_KEY` | המפתח משלב 1 |
| `WHATSAPP_TOKEN` | הטוקן הקבוע משלב 2.4 |
| `WHATSAPP_PHONE_NUMBER_ID` | ה-Phone number ID משלב 2.3 |
| `WHATSAPP_APP_SECRET` | ה-App secret משלב 2.5 |
| `WHATSAPP_VERIFY_TOKEN` | מחרוזת סודית כלשהי שתבחרו (למשל `elad3d-verify-8271`) |

אחרי ההוספה עושים Deploy מחדש לאתר.

## שלב 4 — חיבור ה-Webhook
1. ב-Meta: WhatsApp ← Configuration ← Webhook ← Edit.
2. Callback URL: `https://elad-3d.netlify.app/.netlify/functions/whatsapp-webhook`
3. Verify token: אותה מחרוזת ששמתם ב-`WHATSAPP_VERIFY_TOKEN`.
4. Verify and save, ואז ב-Webhook fields מסמנים **messages** (Subscribe).

זהו — שלחו הודעה למספר ותקבלו תשובה מ-Claude.

## שינוי ההתנהגות
- את הטון, המידע על העסק והכללים עורכים ב-`SYSTEM_PROMPT` בתוך `whatsapp-webhook.js`.
- המוצרים והמחירים נקראים אוטומטית מ-`index.html` באתר החי, אין צורך לעדכן אותם בנפרד.
- אם Claude לא זמין, הלקוח מקבל הודעה קבועה: "אלעד יחזור אליך בהקדם".

## עלות
כל תשובה היא קריאה אחת ל-Claude API (מודל Claude Opus 5.5, ברמת מאמץ נמוכה), בדרך כלל שבריר סנט להודעה.
ב-WhatsApp, תשובות ללקוח שכתב לכם ב-24 השעות האחרונות הן ללא עלות מצד Meta.
