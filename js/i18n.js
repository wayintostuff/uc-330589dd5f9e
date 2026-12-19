// Interface language: English (default) or Arabic. No DOM here.
//  t(text, vars)  interface text in the current language; {name} placeholders.
//  tc(english)    Arabic translation of an English content string, or null.
// The Arabic duas themselves always come from content.json, never from here.

let lang = 'en';
let contentAr = {};

export function setLang(l) { lang = l === 'ar' ? 'ar' : 'en'; }
export function isAr() { return lang === 'ar'; }
export function setContentAr(map) { contentAr = map && typeof map === 'object' ? map : {}; }

const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
// Arabic-Indic digits in the Arabic view.
export function digits(s) { return lang === 'ar' ? String(s).replace(/[0-9]/g, (d) => AR_DIGITS[d]) : String(s); }
export function num(n) { return digits(n); }

export function t(key, vars = {}) {
  const tpl = lang === 'ar' && Object.hasOwn(AR, key) ? digits(AR[key]) : key;
  return tpl.replace(/\{(\w+)\}/g, (m, k) => {
    if (!(k in vars)) return m;
    return typeof vars[k] === 'number' ? num(vars[k]) : String(vars[k]);
  });
}

export function tc(english) {
  if (lang !== 'ar' || typeof english !== 'string') return null;
  const a = contentAr[english];
  return typeof a === 'string' ? digits(a) : null;
}

// Keys are the English interface text exactly as written in app.js.
export const AR = {
  // counters: words
  Round: 'الشوط', round: 'الشوط', Lap: 'الشوط', lap: 'الشوط', rounds: 'الأشواط', laps: 'الأشواط',
  Tawaf: 'الطواف', "Sa'i": 'السعي', 'Extra tawaf': 'طواف التطوع',
  completed: 'مكتمل', active: 'الحالي', 'not yet': 'لم يبدأ',

  // shell
  'Not saved: your last change ({ns}) could not be stored on this phone ({err}). Do not rely on the counter until this warning disappears.': 'لم يُحفظ: تعذّر حفظ آخر تغيير ({ns}) على هذا الهاتف ({err}). لا تعتمد على العدّاد حتى يختفي هذا التنبيه.',
  'Umrah & Madinah companion': 'رفيق العمرة والمدينة',
  'Umrah & Madinah': 'العمرة والمدينة',
  Back: 'رجوع', Home: 'الرئيسية', 'Update available.': 'يتوفر تحديث.', Details: 'التفاصيل',
  'My journey': 'رحلتي', 'Perform Umrah': 'أداء العمرة', 'My duas': 'أدعيتي', Settings: 'الإعدادات',
  'Main navigation': 'التنقل الرئيسي',

  // items
  Excerpt: 'مقتطف', 'Quran wording: verify': 'لفظ القرآن: للتحقق', Evening: 'المساء', Reference: 'المرجع',
  'Meaning and reference': 'المعنى والمرجع', 'Meaning, not the original wording': 'ترجمة المعنى، وليست اللفظ الأصلي',
  'Only on this phone': 'على هذا الهاتف فقط', 'Suggestions:': 'اقتراحات:',

  // home
  'All 7 {units} completed': 'اكتملت {units} السبعة',
  '{Unit} {n} of 7 · {done} completed': '{Unit} {n} من 7 · المكتمل {done}',
  ' · paused': ' · متوقف مؤقتًا',
  'Step {n} of 11 · {title}': 'الخطوة {n} من 11 · {title}',
  'Resume Umrah': 'متابعة العمرة', 'Umrah in progress': 'العمرة جارية', 'Next step': 'الخطوة التالية',
  'All Umrah steps are marked done.': 'جميع خطوات العمرة مؤشَّر عليها بأنها تمّت.', 'Review steps': 'مراجعة الخطوات',
  'Extra tawaf in progress': 'طواف التطوع جارٍ', 'Resume extra tawaf': 'متابعة طواف التطوع',
  'Content {v} · religious review in progress': 'المحتوى {v} · المراجعة الشرعية جارية',
  'The Arabic translation of the guidance is a draft under review.': 'الترجمة العربية للإرشادات مسودة قيد المراجعة.',
  'Checking offline status…': 'جارٍ التحقق من العمل دون اتصال…',
  'Preparing offline content…': 'جارٍ تجهيز المحتوى للعمل دون اتصال…',
  'Offline ready': 'جاهز دون اتصال',
  'Offline preparation failed': 'تعذّر التجهيز للعمل دون اتصال',
  'Update available': 'يتوفر تحديث',
  'Offline mode not supported in this browser': 'العمل دون اتصال غير مدعوم في هذا المتصفح',

  // sections, steps
  'This screen is for the other gender setting. Change it in Settings to view it.': 'هذه الصفحة للجنس الآخر في الإعدادات. غيّر الإعداد لعرضها.',
  'Reference only. Counting happens in Perform Umrah.': 'للاطلاع فقط. العدّ يكون في «أداء العمرة».',
  'Start the Umrah guide at step 1': 'ابدأ دليل العمرة من الخطوة 1',
  'Starting the guide does not mark any step done. You mark each step yourself.': 'بدء الدليل لا يؤشّر على أي خطوة بأنها تمّت، فأنت تؤشّر على كل خطوة بنفسك.',
  'Resume: step {n} · {title}': 'متابعة: الخطوة {n} · {title}',
  'All steps marked done.': 'جميع الخطوات مؤشَّر عليها بأنها تمّت.',
  ' (done)': ' (تمّت)', Next: 'التالية', Also: 'أيضًا', 'Not included, and why': 'ما لم يُدرج، ولماذا',
  'Step {n} of {total}': 'الخطوة {n} من {total}', 'Step progress': 'تقدّم الخطوة',
  '✓ Step {n} marked done': '✓ الخطوة {n} تمّت',
  'Next: step {n} · {title}': 'التالي: الخطوة {n} · {title}',
  'Mark as not done': 'إلغاء التأشير', 'Mark as not done?': 'إلغاء التأشير؟',
  'Step {n} will be shown as not done. Nothing else changes.': 'ستظهر الخطوة {n} على أنها لم تتمّ، ولن يتغيّر شيء آخر.',
  'Mark not done': 'إلغاء التأشير',
  'Mark hair done · Umrah complete': 'تمّ الحلق أو التقصير · تمّت العمرة',
  'Mark step {n} done': 'تمّت الخطوة {n}',
  'Mark Umrah complete?': 'التأشير على تمام العمرة؟',
  'Mark the final step done only after the hair has been shaved or shortened.': 'لا تؤشّر على الخطوة الأخيرة إلا بعد الحلق أو التقصير.',
  'Yes, mark complete': 'نعم، تمّت',
  'Look ahead: step {n} (does not mark this step)': 'اطّلع على الخطوة {n} (لا يؤشّر على هذه الخطوة)',
  'Back: step {n}': 'رجوع: الخطوة {n}',

  // counter
  '{name} · {Unit} {n} of 7': '{name} · {Unit} {n} من 7',
  '{name} · all 7 {units} completed': '{name} · اكتملت {units} السبعة',
  'Step {n} of 11': 'الخطوة {n} من 11',
  'Extra tawaf #{n} · separate from your Umrah': 'طواف التطوع رقم {n} · منفصل عن عمرتك',
  'Completed: {done} of 7': 'المكتمل: {done} من 7',
  ' · PAUSED': ' · متوقف مؤقتًا',
  'Previewing {unit} {v}. Counter unchanged: {done} completed, active {unit} {n}.': 'تطّلع على {unit} {v}. العدّاد لم يتغيّر: المكتمل {done}، و{unit} الحالي {n}.',
  'Return to active {unit} {n}': 'العودة إلى {unit} الحالي {n}',
  'Paused for salah': 'متوقف للصلاة',
  '{Unit} {n} is not counted. Completed stays at {done}.': '{Unit} {n} لم يُحتسب. يبقى المكتمل {done}.',
  "Pray two rak'ahs when done:": 'صلِّ ركعتين بعد الانتهاء:',
  'Start new voluntary tawaf': 'بدء طواف تطوع جديد',
  'Start a new extra tawaf?': 'بدء طواف تطوع جديد؟',
  'The counter starts again at 0. Your Umrah record is not affected.': 'يبدأ العدّاد من 0 من جديد، ولا يتأثر سجل عمرتك.',
  'Start new': 'بدء جديد', 'Back to Extra tawaf': 'العودة إلى طواف التطوع',
  "Tawaf counted. Your Umrah is not finished yet: the next steps are the two rak'ahs, Zamzam and sa'i.": 'احتُسب الطواف. لم تنتهِ عمرتك بعد: الخطوات التالية هي الركعتان وزمزم والسعي.',
  "Sa'i counted. Your Umrah is not finished yet: the last step is the hair.": 'احتُسب السعي. لم تنتهِ عمرتك بعد: الخطوة الأخيرة هي الحلق أو التقصير.',
  'Go to step {n} · {title}': 'انتقل إلى الخطوة {n} · {title}',
  'Continue to step {n} · {title}': 'تابع إلى الخطوة {n} · {title}',
  'Themes to show': 'المواضيع المعروضة', 'Tawaf themes': 'مواضيع الطواف', "Sa'i themes": 'مواضيع السعي', None: 'بدون',
  'Unsure of the count?': 'شككت في العدد؟',
  'The app never changes the count by itself. If you decide on a lower number, use “Undo last completed” below.': 'التطبيق لا يغيّر العدد من تلقاء نفسه. إن بنيت على عدد أقل فاستعمل «تراجع عن آخر شوط» في الأسفل.',
  '{Unit} themes': 'مواضيع {Unit}', 'Previous {unit} theme': 'موضوع {unit} السابق', 'Next {unit} theme': 'موضوع {unit} التالي',
  '{Unit} {n} theme': 'موضوع {Unit} {n}', '{Unit} progress': 'تقدّم {Unit}',
  'View {unit} {n} theme ({state})': 'عرض موضوع {unit} {n} ({state})',
  'Yemeni Corner → Black Stone': 'من الركن اليماني إلى الحجر الأسود',
  'On Safa and on Marwa': 'على الصفا وعلى المروة',
  'Paused for salah. Resume to continue counting.': 'متوقف للصلاة. تابع لمواصلة العدّ.',
  'Viewing another {unit}. Return to {unit} {n} to count it.': 'تطّلع على {unit} آخر. عُد إلى {unit} {n} لاحتسابه.',
  'All 7 {units} are complete.': 'اكتملت {units} السبعة.',
  'Resume {unit} {n}': 'متابعة {unit} {n}',
  'Complete {unit} {n}': 'إتمام {unit} {n}',
  'Saved ✓': 'حُفظ ✓', 'Pause for salah': 'توقّف للصلاة', 'Undo last completed': 'تراجع عن آخر شوط',
  'Correct an earlier stage?': 'تصحيح مرحلة سابقة؟',
  'You already continued past {name}. Undo will lower the {name} count from {a} to {b} and show this step as not done. Your other steps and counters stay as they are.': 'لقد تابعت بعد {name}. التراجع سيُنقص عدد {name} من {a} إلى {b} ويُظهر هذه الخطوة على أنها لم تتمّ. تبقى خطواتك وعدّاداتك الأخرى كما هي.',
  'Undo anyway': 'تراجع على أي حال',
  'Core duas': 'الأدعية الأساسية', 'Personal prompts': 'تذكير شخصي', 'My list:': 'قائمتي:',
  'Your list is empty.': 'قائمتك فارغة.', 'Edit in My duas': 'تعديل في «أدعيتي»',

  // extra tawaf
  'Extra tawaf #{n}': 'طواف التطوع رقم {n}',
  'Open extra tawaf counter': 'فتح عدّاد طواف التطوع', 'Resume extra tawaf counter': 'متابعة عدّاد طواف التطوع',

  // journey
  'Your bookings and day plan are not in the app. Import them on this phone from the private itinerary file (itinerary.private.json) or from an export code sent from the other phone.': 'حجوزاتك وخطة أيامك ليست في التطبيق. استوردها على هذا الهاتف من ملف الرحلة الخاص (itinerary.private.json) أو من رمز تصدير مُرسل من الهاتف الآخر.',
  'Import inside the installed Home Screen app: it has its own storage, separate from Safari.': 'استورد داخل التطبيق المثبّت على الشاشة الرئيسية، فله تخزين خاص منفصل عن سفاري.',
  Bookings: 'الحجوزات', 'Day by day': 'يومًا بيوم', 'Meeting points': 'أماكن الالتقاء',
  Today: 'اليوم', 'Tap a day to open it.': 'اضغط على اليوم لفتحه.', 'Tap a booking to see the details.': 'اضغط على الحجز لرؤية التفاصيل.',
  'Edit meeting points in My duas': 'تعديل أماكن الالتقاء في «أدعيتي»',
  'Replace or remove the itinerary': 'استبدال الرحلة أو حذفها',
  'Remove itinerary from this phone': 'حذف الرحلة من هذا الهاتف', 'Remove itinerary?': 'حذف الرحلة؟',
  'Bookings and day plan will be deleted from this phone. Duas, settings and progress stay.': 'ستُحذف الحجوزات وخطة الأيام من هذا الهاتف، وتبقى الأدعية والإعدادات والتقدّم.',
  Remove: 'حذف',

  // import / export
  'Paste an export code or the itinerary JSON': 'الصق رمز التصدير أو ملف الرحلة (JSON)',
  'Import code': 'رمز الاستيراد',
  'Not imported: {err} Nothing on this phone was changed.': 'لم يتم الاستيراد: {err} لم يتغيّر شيء على هذا الهاتف.',
  'File too large.': 'الملف كبير جدًا.', Import: 'استيراد', 'Choose file…': 'اختر ملفًا…', 'or paste a code:': 'أو الصق رمزًا:',
  'Check code': 'فحص الرمز', Preview: 'معاينة', 'Exported {when}': 'صُدّر في {when}',
  ' · will replace what is on this phone': ' · سيستبدل ما على هذا الهاتف',
  'Settings and worship progress are only imported if you tick them.': 'لا تُستورد الإعدادات وتقدّم العبادة إلا إذا اخترتها.',
  'Import selected': 'استيراد المحدد', 'Nothing selected.': 'لم يُحدَّد شيء.',
  'Replace data on this phone?': 'استبدال البيانات على هذا الهاتف؟',
  'This replaces: {list}. Other data stays unchanged.': 'سيُستبدل: {list}. تبقى البيانات الأخرى كما هي.',
  Replace: 'استبدال', 'Could not save: {list}': 'تعذّر الحفظ: {list}', 'Imported: {list}': 'تم الاستيراد: {list}',
  'Personal dua lists': 'قوائم الأدعية الشخصية', 'Private itinerary': 'الرحلة الخاصة', 'Worship progress': 'تقدّم العبادة',
  Export: 'تصدير',
  "The code is not encrypted. Anyone who has it can read the names, duas and bookings in it. Send it only to your spouse's phone and delete the message afterwards.": 'الرمز غير مشفّر، ويستطيع كل من يملكه قراءة الأسماء والأدعية والحجوزات التي فيه. أرسله إلى هاتف زوجك أو زوجتك فقط، واحذف الرسالة بعد ذلك.',
  'Create export code': 'إنشاء رمز التصدير', 'Select at least one category.': 'اختر فئة واحدة على الأقل.',
  'Export code': 'رمز التصدير', Copy: 'نسخ', Copied: 'تم النسخ', 'Select and copy the code': 'حدّد الرمز وانسخه', 'Share…': 'مشاركة…',

  // my duas
  'Notes written on other screens': 'ملاحظات مكتوبة في صفحات أخرى', '(empty)': '(فارغ)',
  Edit: 'تعديل', 'Edit entry {n}': 'تعديل البند {n}', Delete: 'حذف', 'Delete this entry?': 'حذف هذا البند؟',
  'Delete entry {n}': 'حذف البند {n}', Add: 'إضافة', male: 'ذكر', female: 'أنثى', Save: 'حفظ', Cancel: 'إلغاء',

  // settings
  'English shows the duas in Arabic with English meanings. العربية shows the whole app in Arabic.': 'English يعرض الأدعية بالعربية مع معانيها بالإنجليزية. العربية تعرض التطبيق كله بالعربية.',
  'I am': 'أنا', Male: 'رجل', Female: 'امرأة',
  'Shows the men’s or women’s items and the female wording where the content supplies one. Your progress is not changed.': 'يعرض ما يخص الرجال أو النساء، وصيغة المؤنث حيث يوفّرها المحتوى. لا يتغيّر تقدّمك.',
  'Arabic text size': 'حجم النص العربي', 'Smaller Arabic text': 'تصغير النص العربي', 'Larger Arabic text': 'تكبير النص العربي',
  Appearance: 'المظهر', 'Match iPhone': 'مثل الآيفون', Light: 'فاتح', Dark: 'داكن',
  'Keep screen awake': 'إبقاء الشاشة مضاءة', 'Keep the screen on while the app is open': 'إبقاء الشاشة مضاءة ما دام التطبيق مفتوحًا',
  'Status: {s}': 'الحالة: {s}', 'If it does not work': 'إن لم يعمل',
  off: 'متوقف', 'on — screen will stay awake': 'يعمل — ستبقى الشاشة مضاءة',
  'not supported here — use Auto-Lock instead (see below)': 'غير مدعوم هنا — استعمل القفل التلقائي بدلًا منه (انظر أدناه)',
  'could not be turned on — use Auto-Lock instead': 'تعذّر تشغيله — استعمل القفل التلقائي بدلًا منه',
  'released (will retry when the app is visible)': 'توقف (سيُعاد المحاولة عند ظهور التطبيق)',
  "Settings → Display & Brightness → Auto-Lock → Never, before tawaf and sa'i. Set it back to your usual time afterwards (e.g. 30 seconds) to save battery.": 'الإعدادات ← شاشة العرض والإضاءة ← القفل التلقائي ← أبدًا، قبل الطواف والسعي. وأعِده بعد ذلك إلى وقتك المعتاد (مثل 30 ثانية) لتوفير البطارية.',
  Offline: 'دون اتصال', 'Storage: {s}': 'التخزين: {s}', 'Check offline files again': 'إعادة فحص ملفات العمل دون اتصال',
  'persistent storage granted': 'تم منح التخزين الدائم',
  'not marked persistent (iOS decides; keep an export as backup)': 'غير دائم (يقرّر ذلك نظام iOS؛ احتفظ برمز تصدير احتياطي)',
  'persistence API not available': 'خاصية التخزين الدائم غير متوفرة', 'checking…': 'جارٍ التحقق…',
  'Move data between phones': 'نقل البيانات بين الهاتفين', 'Install on iPhone': 'التثبيت على الآيفون',
  'Open the app’s https address in Safari.': 'افتح عنوان التطبيق (https) في سفاري.',
  'Tap Share → Add to Home Screen. Keep “Open as Web App” on.': 'اضغط مشاركة ← إضافة إلى الشاشة الرئيسية. وأبقِ «الفتح كتطبيق ويب» مفعّلًا.',
  'Open the app from the Home Screen icon.': 'افتح التطبيق من أيقونته على الشاشة الرئيسية.',
  'Wait for “Offline ready” on the home screen.': 'انتظر ظهور «جاهز دون اتصال» في الصفحة الرئيسية.',
  'Import the itinerary and personal duas inside the installed app.': 'استورد الرحلة والأدعية الشخصية داخل التطبيق المثبّت.',
  'Test in airplane mode: force-close, reopen, open every section.': 'اختبر في وضع الطيران: أغلق التطبيق تمامًا، ثم افتحه، وافتح كل قسم.',
  'Safari and the Home Screen app keep separate storage. Data entered in Safari does not appear in the installed app.': 'لسفاري وللتطبيق المثبّت تخزين منفصل، فالبيانات المُدخلة في سفاري لا تظهر في التطبيق المثبّت.',
  'iOS may clear website data if the phone runs very low on storage or the app is unused for weeks. Keep an export code as a backup.': 'قد يمسح نظام iOS بيانات المواقع إذا امتلأت ذاكرة الهاتف تقريبًا أو لم يُستعمل التطبيق لأسابيع. احتفظ برمز تصدير احتياطي.',
  'About the content': 'عن المحتوى',
  'Content version {v}. Religious review is in progress: Quran wording and hadith references are still being checked.': 'إصدار المحتوى {v}. المراجعة الشرعية جارية: ما زال التحقق من ألفاظ القرآن ومراجع الأحاديث مستمرًا.',
  Reset: 'إعادة الضبط', 'Reset Umrah progress': 'إعادة ضبط تقدّم العمرة', 'Reset Umrah progress?': 'إعادة ضبط تقدّم العمرة؟',
  "Tawaf, sa'i and all step marks go back to the start. Personal duas, itinerary, settings and the extra tawaf counter are kept.": 'يعود الطواف والسعي وجميع تأشيرات الخطوات إلى البداية. وتبقى الأدعية الشخصية والرحلة والإعدادات وعدّاد طواف التطوع.',
  'Reset Umrah': 'إعادة ضبط العمرة', 'Umrah progress reset': 'أُعيد ضبط تقدّم العمرة',
  'Reset extra tawaf counter': 'إعادة ضبط عدّاد طواف التطوع', 'Reset extra tawaf?': 'إعادة ضبط طواف التطوع؟',
  'Only the extra tawaf counter is reset.': 'يُعاد ضبط عدّاد طواف التطوع فقط.',
  'Delete ALL app data on this phone': 'حذف جميع بيانات التطبيق من هذا الهاتف', 'Delete everything?': 'حذف كل شيء؟',
  'Deletes personal duas, itinerary, map pictures, settings and progress from this phone. This cannot be undone. Export first if you need a copy.': 'يحذف الأدعية الشخصية والرحلة وصور الخرائط والإعدادات والتقدّم من هذا الهاتف، ولا يمكن التراجع عن ذلك. صدّر نسخة أولًا إن احتجت.',
  'Delete everything': 'حذف كل شيء', 'Are you sure?': 'هل أنت متأكد؟',
  'All personal data in this app will be gone.': 'ستُحذف جميع البيانات الشخصية في هذا التطبيق.', 'Yes, delete all': 'نعم، احذف الكل',
  'A new version is ready. Your progress and personal data are kept.': 'إصدار جديد جاهز. يبقى تقدّمك وبياناتك الشخصية.',
  'Finish or reset the counter in progress before updating.': 'أكمل العدّاد الجاري أو أعِد ضبطه قبل التحديث.',
  'Apply update now': 'تطبيق التحديث الآن', OK: 'موافق',

  // offline worker
  'The offline worker did not answer.': 'لم يستجب مشغّل العمل دون اتصال.',
  'Version {v}. {n} files stored for offline use.': 'الإصدار {v}. حُفظ {n} ملفًا للعمل دون اتصال.',
  'Running version {v}.': 'الإصدار العامل {v}.', 'Missing: {list}': 'ناقص: {list}',
  'Could not start offline support: {err}': 'تعذّر تشغيل العمل دون اتصال: {err}',
  'Some files could not be downloaded. Check the connection and reopen the app.': 'تعذّر تنزيل بعض الملفات. تحقّق من الاتصال وأعِد فتح التطبيق.',
  'An update could not be downloaded. The current version keeps working.': 'تعذّر تنزيل تحديث. يستمر الإصدار الحالي في العمل.',
  'Finish the counter in progress first.': 'أكمل العدّاد الجاري أولًا.', 'No update waiting.': 'لا يوجد تحديث بانتظار التطبيق.',
  'Some saved data could not be read and was set aside ({list}). Defaults are shown for that part. Other data is unaffected.': 'تعذّرت قراءة بعض البيانات المحفوظة فوُضعت جانبًا ({list}). تُعرض القيم الافتراضية لذلك الجزء، ولا تتأثر البيانات الأخرى.',
  // maps & gates
  'Maps & gates': 'الخرائط والأبواب', Gates: 'الأبواب', 'My maps': 'خرائطي',
  Makkah: 'مكة', Madinah: 'المدينة', Other: 'أخرى', Place: 'المكان', Name: 'الاسم',
  'Pictures you add stay on this phone only. They are not on the website and not in export codes: add them on each phone.': 'الصور التي تضيفها تبقى على هذا الهاتف فقط، فهي ليست على الموقع ولا في رموز التصدير: أضفها على كل هاتف.',
  'Loading pictures…': 'جارٍ تحميل الصور…', 'No pictures for this place yet.': 'لا توجد صور لهذا المكان بعد.', 'No pictures yet.': 'لا توجد صور بعد.',
  'Open picture: {name}': 'فتح الصورة: {name}', 'Pictures could not be read: {err}': 'تعذّرت قراءة الصور: {err}',
  'Name (optional), e.g. Gate 79 sign': 'الاسم (اختياري)، مثل: لوحة الباب 79',
  'Saving picture…': 'جارٍ حفظ الصورة…', 'Picture saved on this phone': 'حُفظت الصورة على هذا الهاتف', 'Not saved: {err}': 'لم تُحفظ: {err}',
  'Take or choose a picture': 'التقط صورة أو اخترها',
  'This picture is not on this phone.': 'هذه الصورة ليست على هذا الهاتف.',
  'Zoom out': 'تصغير', 'Zoom in': 'تكبير', 'Pinch to zoom as well. Scroll the picture to move around.': 'يمكنك أيضًا التكبير بإصبعين، واسحب الصورة للتنقل فيها.',
  // duas from the Quran (interface only; the Quranic text comes from quran-duas.json)
  'Duas from the Quran': 'أدعية من القرآن',
  'Move between duas': 'التنقّل بين الأدعية', '{i} of {n}': '{i} من {n}', 'Previous dua': 'الدعاء السابق', 'Next dua': 'الدعاء التالي',
  'Each dua shows the words to say, with the full verse and who made the dua.': 'يعرض كل دعاء ما يُقال، مع الآية كاملة ومن دعا به.',
  'The copyright notices below are in English, as Tanzil publishes them.': 'إشعارا الحقوق أدناه بالإنجليزية كما ينشرهما مشروع تنزيل.',
  'Show duas': 'عرض الأدعية', 'By need': 'حسب الحاجة', 'By who made the dua': 'حسب من دعا به',
  'Saved in My duas': 'محفوظ في أدعيتي', 'Save to My duas': 'احفظه في أدعيتي', 'Remove from My duas': 'أزِله من أدعيتي',
  'Removed from My duas': 'أُزيل من أدعيتي', 'Could not save on this phone.': 'تعذّر الحفظ على هذا الهاتف.',
  Copy: 'نسخ', Copied: 'تم النسخ', 'Copy failed. Select the text and copy it instead.': 'تعذّر النسخ. حدّد النص وانسخه يدويًا.',
  'Copy the longer form': 'نسخ الصيغة الأطول', 'Longer form': 'الصيغة الأطول',
  'The dua': 'الدعاء', 'The dua (part of the verse)': 'الدعاء (جزء من الآية)',
  'Full verse': 'الآية كاملة', 'Full verses': 'الآيات كاملة', 'The marked words are the saved dua.': 'الكلمات المظلّلة هي الدعاء المحفوظ.',
  'Who made it': 'من دعا به', 'The dua part': 'موضع الدعاء', 'The words to say': 'ما يُقال', Note: 'ملاحظة',
  'Note for personal use': 'ملاحظة للاستعمال الشخصي', Kind: 'النوع', 'Translation note': 'ملاحظة على الترجمة', 'Left out': 'ما لم يُدرج',
  Sources: 'المصادر',
  'Arabic: Tanzil Quran Text (Uthmani, version 1.1), copied unchanged.': 'النص العربي: نص القرآن من مشروع تنزيل (الرسم العثماني، الإصدار 1.1)، منقول دون أي تغيير.',
  'English meaning: Saheeh International, from Tanzil, for non-commercial use.': 'المعنى بالإنجليزية: ترجمة صحيح إنترناشيونال من موقع تنزيل، للاستعمال غير التجاري.',
  'Tanzil copyright notice': 'إشعار حقوق مشروع تنزيل',
  'The duas could not be loaded. Open the app once with an internet connection, then try again.': 'تعذّر تحميل الأدعية. افتح التطبيق مرة مع اتصال بالإنترنت ثم حاول مجددًا.',
  'Duas saved from the Quran': 'أدعية محفوظة من القرآن',
  'None saved yet. Open a dua and tap Save to My duas.': 'لم تحفظ شيئًا بعد. افتح دعاءً واضغط «احفظه في أدعيتي».',
  'Browse duas from the Quran': 'تصفّح الأدعية من القرآن',
  'Save name': 'حفظ الاسم', Saved: 'حُفظ', 'Delete picture': 'حذف الصورة', 'Delete this picture?': 'حذف هذه الصورة؟',
  'It is removed from this phone. This cannot be undone.': 'ستُحذف من هذا الهاتف، ولا يمكن التراجع عن ذلك.', 'Picture deleted': 'حُذفت الصورة',
};
