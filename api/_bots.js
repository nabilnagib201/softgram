// ============================================================
// SoftWeb — نشاط الحسابات التجريبية (api/_bots.js)
// كل حساب ليه شخصية ثابتة (اهتمام، أسلوب، وقت نشاط) مستخرجة من
// اسمه، فالكلام بيتغيّر من حساب لحساب. النشاط بييجي على دفعات
// كل نص ساعة تقريبًا: منشور أو اتنين، ردود مترابطة، إعجابات،
// متابعات، رسالة في الغرفة، ولقطة. كله كتابات صغيرة على الداتابيز.
// ============================================================

const { query, MAX_POSTS, MAX_MESSAGES } = require('./_db');

const ROOM = 'عام';
const MAX_STORIES = 60;
const MIN_GAP_MIN = 22;
const MAX_GAP_MIN = 65;
const MAX_POSTS_PER_BURST = 3;
const MAX_LIKES_PER_POST = 46;

/* ---------------- شخصيات ---------------- */

function hashOf(text) {
  let hash = 7;
  const value = String(text || '');
  for (let i = 0; i < value.length; i += 1) hash = (hash * 31 + value.charCodeAt(i)) % 1000003;
  return hash;
}

function pick(list, seed) {
  if (!list || !list.length) return '';
  const index = seed == null ? Math.floor(Math.random() * list.length) : seed % list.length;
  return list[index];
}

function chance(probability) {
  return Math.random() < probability;
}

function between(min, max) {
  return min + Math.floor(Math.random() * (max - min + 1));
}

const CITIES = ['القاهرة', 'الجيزة', 'الإسكندرية', 'طنطا', 'المنصورة', 'أسيوط', 'المنيا', 'بورسعيد', 'الزقازيق', 'سوهاج', 'الفيوم', 'دمياط'];
const TOOLS = ['VS Code', 'React', 'Python', 'Figma', 'Notion', 'GitHub', 'Vercel', 'Flutter', 'Excel', 'Canva'];

const TOPICS = {
  tech: {
    posts: [
      'جربت {tool} النهاردة، حسيت إني كنت ماشي ببطء قبل كده',
      'أي حد بيبدأ برمجة: ابدأ بمشروع صغير وخلصه، مش بفيديوهات',
      'صلّحت بق اللي مضايقني من يومين، إحساس أحسن من القهوة ☕',
      'حاجات صغيرة بتفرق في الكود: أسماء واضحة وتقسيم صح',
      'قعدت ساعة أدور على غلطة، كانت فاصلة واحدة 😑',
      'مشروعي الجديد بدأ يشتغل من غير أخطاء، أول مرة من الصبح',
      'سؤال للمبرمجين: بتفضّل تبدأ بالواجهة ولا بالداتابيز؟',
      'الـ {tool} بقى بيوفر عليا وقت كبير، بس لسه بكتب كل حاجة بإيدي'
    ],
    comments: ['جامد، كمل كده', 'أنا كمان بمر بنفس الحكاية', 'نصيحة مني: اختبر على طول', 'شغل نظيف 👌', 'بتحب الشغل على الواجهة ولا الباك؟', 'حسيت بيك في السطر الأخير 😅']
  },
  study: {
    posts: [
      'ذاكرت ساعتين وخلاص مخي وقف، حد عنده طريقة أحسن؟',
      'مذاكرة الصبح بتفرق فعلًا، جربتها أسبوع والنتيجة مختلفة',
      'امتحان قرب ومش عارف أبدأ منين 😮‍💨',
      'لقيت طريقة حلوة: ٢٥ دقيقة تركيز و٥ راحة، الشغل بقى أسهل',
      'مفيش حاجة بتتذاكر مرة واحدة، التكرار هو السر',
      'خلصت الفصل اللي كنت مأجله من أسبوعين 🎉',
      'سؤال: بتذاكروا بموسيقى ولا سكوت تام؟',
      'دفتر ملاحظات صغير أحسن من ألف تطبيق'
    ],
    comments: ['ربنا يوفقك', 'نفسي ألتزم بالطريقة دي', 'الله ينور عليك', 'المذاكرة بالليل بتتعبني أكتر', 'جرب تقسم المنهج على أيام', 'أنا كمان محتاج الحافز ده 😅']
  },
  work: {
    posts: [
      'أول شغل فريلانس ليا خلص النهاردة، الحمد لله',
      'التعامل مع العميل محتاج صبر أكتر من الشغل نفسه',
      'عرض شغل جديد، بفكر أبدأ إيه الأول',
      'شغل من البيت مريح، بس لازم حدد وقت للخروج',
      'حد عنده نصيحة عن الأسعار في الفريلانس؟',
      'يوم طويل في الشغل، ومحتاج قهوة تانية',
      'اتعلمت حاجة: اكتب كل حاجة متفق عليها، الكلام بينسى',
      'أول مرة أشتغل مع فريق من مكان تاني، التجربة حلوة'
    ],
    comments: ['بالتوفيق يا صاحبي', 'كلامك صح في موضوع الكتابة', 'أنا بمر بنفس التجربة', 'شغل ممتاز 👏', 'قولي بتحدد سعرك إزاي؟', 'ربنا يوسع عليك']
  },
  sport: {
    posts: [
      'الجيم النهاردة كان قاسي، بس خلصت التمرين كله 💪',
      'المشي نص ساعة بيغير اليوم، جربوا',
      'رجعت أتمرن بعد شهر توقف، الجسم بيفتكر بسرعة',
      'حد عنده جدول تمارين بسيط للبيت؟',
      'الرياضة مش للشكل بس، المزاج بقى أحسن بكتير',
      'أول مرة أجري ٥ كيلو من غير ما أقف 🎯',
      'الأكل أهم من التمرين، اتعلمت ده متأخر',
      'يوم راحة النهاردة، ومحتاجه فعلًا'
    ],
    comments: ['عاش يا بطل', 'كمل كده 💪', 'أنا محتاج الحماس ده', 'بتمرن في البيت ولا الجيم؟', 'ماشاء الله، إنجاز', 'الاستمرارية هي الأهم']
  },
  food: {
    posts: [
      'عملت {food} النهاردة أول مرة، طلعت حلوة الحمد لله',
      'أحسن حاجة في الشتا: حاجة سخنة وأهل قاعدين',
      'حد جرب المطعم الجديد اللي في {city}؟',
      'الطبخ مش صعب، بس محتاج ترتيب',
      'فطار النهاردة كان أحلى حاجة في اليوم',
      'أنا من الناس اللي تحب القهوة سادة، حد معايا؟',
      'جربت أعمل حاجة جديدة في المطبخ، النتيجة كانت مفاجأة 😅',
      'أكل البيت مفيش زيه'
    ],
    comments: ['بالهنا والشفا', 'ابعت الوصفة بقى 😄', 'شكلها حلوة', 'أنا كمان بحب القهوة السادة', 'جربت المطعم ده فعلًا، حلو', 'جوعتني 😅']
  },
  travel: {
    posts: [
      'رحلة قصيرة في الويكند بتعمل فرق في الأسبوع كله',
      'أحلى حاجة في {city}: المشي بدري قبل الزحمة',
      'أول مرة أسافر لوحدي، تجربة محتاجة شجاعة',
      'حد عنده مكان قريب يستاهل يوم كامل؟',
      'الصور مش بتوصف الجو الحقيقي 🌅',
      'رجعت من السفر ومحتاج إجازة تانية 😅',
      'خططت رحلة بسيطة بميزانية قليلة، وطلعت أحلى من المتوقع',
      'الشنطة الصغيرة بتخليكي تسافري أسهل'
    ],
    comments: ['نفسي أروح المكان ده', 'بالتوفيق في رحلتك', 'صور تحفة 🌅', 'قولي الميزانية كانت كام؟', 'أنا كمان بحب أسافر لوحدي', 'المشي بدري أفضل حاجة']
  },
  music: {
    posts: [
      'أغنية الصبح بتحدد مزاج اليوم كله',
      'رجعت أسمع ألبومات قديمة، لسه حلوة',
      'حد عنده قائمة أغاني للشغل؟',
      'اتعلمت أول لحن على الجيتار 🎸',
      'الموسيقى الهادية أحسن رفيق للمذاكرة',
      'سمعت حاجة جديدة النهاردة وعجبتني جدًا',
      'في حاجة سحرية في الصوت الحي',
      'بسمع نفس الأغنية عشر مرات ومش بزهق'
    ],
    comments: ['ابعت القائمة بقى', 'ذوقك حلو', 'أنا كمان بسمعها كل يوم', 'مبروك أول لحن 🎸', 'حسيت بالكلام', 'الموسيقى بتظبط المزاج']
  },
  cinema: {
    posts: [
      'فيلم النهاردة كان أحسن من المتوقع',
      'حد شاف الفيلم الجديد؟ مستني رأيكم',
      'أفلام السبعينات ليها طعم تاني',
      'قعدت أختار فيلم نص ساعة وخلصت بنفس الفيلم القديم 😅',
      'مشهد واحد بس بيخلي الفيلم كله يستاهل',
      'أنا من الناس اللي تحب تقرا عن الفيلم بعد ما تشوفه',
      'مسلسل قصير أحسن من مسلسل طويل أيامنا دي',
      'قائمة أفلام الويكند جاهزة'
    ],
    comments: ['الفيلم ده تحفة', 'قولي اسمه بقى', 'أنا كمان بعمل كده 😅', 'ذوقك حلو في الأفلام', 'شوفته، مش زي ما توقعت', 'مستني رأيك']
  },
  design: {
    posts: [
      'التصميم البسيط أصعب من المعقد',
      'جربت ألوان جديدة في مشروع صغير، النتيجة عجبتني',
      'المسافات الفاضية هي اللي بتخلي التصميم يبان',
      'أول مرة أستخدم {tool} في تصميم كامل، التجربة حلوة',
      'الخطوط بتفرق أكتر من الصور',
      'حد عنده مصادر لتعلم الواجهات؟',
      'صممت حاجة لنفسي النهاردة، أحلى تدريب',
      'التغذية الراجعة من الناس بتعلّم أكتر من أي كورس'
    ],
    comments: ['تصميمك حلو بجد', 'التفاصيل بتفرق 👌', 'أنا كمان بحب البساطة', 'ابعت المصادر لو لقيت', 'شغل نظيف', 'جرب تقلل العناصر شوية']
  },
  books: {
    posts: [
      'خلصت كتاب النهاردة، أول كتاب في الشهر ده',
      'القراءة قبل النوم أحسن من الموبايل',
      'كتاب صغير غيّر طريقة تفكيري',
      'حد عنده ترشيح لكتاب خفيف؟',
      'بقيت أقرا ٢٠ صفحة كل يوم، الفرق كبير',
      'مكتبتي بقت مليانة وكتب كتير لسه مقرتهاش 😅',
      'جملة واحدة في الكتاب خلتني أقف وأفكر',
      'القراءة بتحل مشاكل مش عارفينها'
    ],
    comments: ['ترشح إيه بعد كده؟', 'حلو جدًا، كمل', 'أنا بحب القراءة قبل النوم', 'الكتاب ده في قائمتي', 'عندك نسخة إلكترونية؟', 'كلامك صح']
  },
  life: {
    posts: [
      'يوم عادي، بس حلو',
      'قهوة الصبح وبعدين أي حاجة تحصل',
      'حاجات صغيرة بتفرح: شمس بعد يوم غيم',
      'محتاج أرتّب يومي من جديد',
      'النت فصل في نص الشغل 😑',
      'بعد سنة، هفتكر الأيام دي وأضحك',
      'حد عنده حاجة بسيطة بتظبط يومه؟',
      'نمت بدري النهاردة، إحساس مختلف'
    ],
    comments: ['يومك سعيد', 'أنا كمان بحب التفاصيل دي', 'النت بيقفل معايا كتير 😅', 'كلام حلو', 'جرب تمشي شوية، بتظبط اليوم', 'القهوة أول حاجة']
  },
  football: {
    posts: [
      'الماتش النهاردة كان حلو، رغم النتيجة',
      'مش متوقع الماتش الجاي، الفرق كلها قريبة',
      'أحسن لاعب في الدوري من وجهة نظري اتغير',
      'حد شاف الهدف التاني؟ تحفة',
      'التحكيم بيفرق في النتيجة أكتر من اللاعيبة',
      'أنا من زمان بشجع نفس الفريق ومش هغيّر',
      'مفيش أحلى من ماتش مع الأصحاب',
      'التحليل بعد الماتش أهم من الماتش نفسه'
    ],
    comments: ['الماتش كان حلو فعلًا', 'أنا متفق معاك', 'الهدف التاني مش طبيعي 🔥', 'التحكيم مشكلة قديمة', 'تشجيع من زمان، احترم', 'النتيجة مشكلتها']
  }
};

/* كلام عام أي حد ممكن يكتبه — بيكسر التكرار */
const GENERIC_POSTS = [
  'الصبح بقى أحلى لما تبدأ بدري',
  'حاجة صغيرة النهاردة فرحتني، وخلاص كفاية',
  'الموبايل بياخد وقت أكتر من اللازم، محتاج تنظيم',
  'خطة الأسبوع اتكتبت، التنفيذ بقى هو التحدي',
  'الجو النهاردة يستاهل مشوار قصير',
  'قتلت الوقت في حاجة مش مفيدة وندمت 😅',
  'أول مرة أعمل حاجة لوحدي من غير مساعدة',
  'التفاصيل الصغيرة هي اللي بتفرق',
  'كل مرة بتعلم حاجة جديدة، بحس إني بدأت من أول وجديد',
  'محتاج يوم راحة من كل حاجة',
  'قعدة مع الأصحاب بتظبط المزاج',
  'فكرة جت في نص الليل، كتبتها قبل ما أنساها',
  'التركيز بقى صعب اليومين دول، حد عنده حل؟',
  'جربت أغير روتيني شوية، النتيجة أحسن',
  'حاجات كتير اتأجلت، النهاردة خلصت واحدة',
  'مفيش حاجة أحلى من إنك تخلص حاجة بدأتها',
  'الحمد لله على يوم هادي',
  'سؤال بسيط: بتفضلوا الشغل الصبح ولا بالليل؟',
  'القراءة عشر دقايق قبل النوم بتفرق',
  'بعد أسبوع صعب، الويكند بقى مطلب',
  'اتعلمت إني مش لازم أعمل كل حاجة في يوم واحد',
  'الحاجة اللي بتتعب فيها هي اللي بتفضل معاك'
];

const FOODS = ['مكرونة بالبشاميل', 'شكشوكة', 'رز بلبن', 'محشي', 'كشري', 'فطير', 'سلطة', 'شوربة عدس'];
const EMOJI = ['😄', '👌', '🔥', '💪', '🎉', '😅', '☕', '🌿', '🎯', '🙌'];
const TAGS = ['#برمجة', '#دراسة', '#شغل', '#رياضة', '#أكل', '#سفر', '#موسيقى', '#أفلام', '#تصميم', '#كتب', '#يوميات', '#كورة'];

const QUESTIONS = [
  'حد عنده رأي؟',
  'مين جرب الحاجة دي؟',
  'إيه أحسن طريقة من تجربتكم؟',
  'حد مر بنفس الموقف؟',
  'نصيحة سريعة؟'
];

const COMMENT_POOL = [
  'كلامك صح', 'الله ينور', 'حلو جدًا', 'عاش يا صاحبي', 'نفس الحكاية عندي',
  'ربنا يوفقك', 'شغل نظيف', 'متفق معاك', 'دي حاجة تستاهل', 'كمل كده',
  'أنا كمان لاحظت ده', 'إيه السر بقى؟', 'محصلش معايا قبل كده', 'تجربة مفيدة',
  'شكرًا إنك شاركت', 'الكلام ده محتاج يتنشر', 'أحلى حاجة قريتها النهاردة'
];

const COMMENT_QUESTIONS = [
  'عملتها إزاي بالظبط؟', 'بتوصل لده إزاي؟', 'فيه تفاصيل أكتر؟',
  'جرّبتها فين؟', 'استغرقت وقت قد إيه؟'
];

const REPLIES = [
  'شكرًا يا صاحبي 🙏', 'دي حكاية طويلة، هحكيلك بعدين', 'أيوه، بالظبط كده',
  'حاولت قبل كده وفشلت، بس دي المرة اللي نجحت', 'هكتب عنها بوست قريب',
  'لو عايز تفاصيل أكتر قولي', 'تمام، هجربها وأقولك النتيجة', 'كلامك يشجع'
];

const ROOM_LINES = [
  'صباح الخير يا جماعة', 'حد هنا؟', 'الغرفة نايمة النهاردة 😅', 'أنا موجود',
  'إيه الأخبار؟', 'حد شاف آخر منشور؟', 'الجو حر النهاردة 🥵',
  'حد عنده شغل فريلانس؟', 'بذاكر ومش قادر أركز', 'أنا من طنطا',
  'الغرفة محتاجة نشاط', 'أهلاً بيكم', 'أنا بجهز مشروع صغير',
  'ربنا يوفقنا كلنا', 'مين من القاهرة هنا؟', 'قهوة الصبح خلصت بسرعة ☕'
];

const ROOM_PAIRS = [
  ['حد جرب يبدأ مشروع صغير لوحده؟', 'أنا بدأت واحد، أصعب حاجة إنك تلتزم'],
  ['الموقع بقى أسرع ولا عندي بس؟', 'عندي برضه أسرع من الصبح'],
  ['حد عنده فكرة نتغدى إيه؟', 'أنا عملت شكشوكة، سهلة وسريعة'],
  ['بذاكر ومش قادر أركز، حد عنده حل؟', 'جرب ٢٥ دقيقة تركيز وبعدها راحة قصيرة'],
  ['مين جرب يشتغل من البيت؟', 'أنا بشتغل من البيت، محتاج تفصل وقت الشغل عن وقت الراحة'],
  ['فيه ماتش النهاردة؟', 'أيوه الساعة ٨، أنا متابع'],
  ['حد عنده كتاب يرشحه؟', 'اقرا حاجة خفيفة الأول، عشان متزهقش'],
  ['الغرفة فاضية ليه؟', 'كله في الشغل، هنرجع بالليل 😄']
];

const PHOTOS = [
  'https://picsum.photos/seed/sw31/900/900',
  'https://picsum.photos/seed/sw32/900/900',
  'https://picsum.photos/seed/sw33/900/900',
  'https://picsum.photos/seed/sw34/900/900',
  'https://picsum.photos/seed/sw35/900/900',
  'https://picsum.photos/seed/sw36/900/900',
  'https://picsum.photos/seed/sw37/900/900',
  'https://picsum.photos/seed/sw38/900/900',
  'https://picsum.photos/seed/sw39/900/900',
  'https://picsum.photos/seed/sw40/900/900',
  'https://picsum.photos/seed/sw41/900/900',
  'https://picsum.photos/seed/sw42/900/900'
];

const TOPIC_KEYS = Object.keys(TOPICS);

function persona(username) {
  const hash = hashOf(username);
  const topic = TOPIC_KEYS[hash % TOPIC_KEYS.length];
  return {
    username: username,
    topic: topic,
    hash: hash,
    emoji: hash % 3 === 0 ? 0 : hash % 3 === 1 ? 1 : 2,
    tags: hash % 4 === 0,
    questions: hash % 5 === 0,
    night: hash % 2 === 0,
    city: pick(CITIES, hash),
    tool: pick(TOOLS, hash >> 3)
  };
}

function fill(text, person) {
  return String(text)
    .replace('{city}', person.city)
    .replace('{tool}', person.tool)
    .replace('{food}', pick(FOODS, person.hash >> 2));
}

const HAS_EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

function buildCaption(person, avoid) {
  const topicPool = TOPICS[person.topic].posts;
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const pool = chance(0.3) ? GENERIC_POSTS : topicPool;
    const base = fill(pick(pool), person);
    let caption = base;
    if (person.questions && chance(0.6)) caption += ' ' + pick(QUESTIONS);
    if (person.emoji && !HAS_EMOJI.test(base) && chance(0.5)) caption += ' ' + pick(EMOJI);
    if (person.tags && chance(0.35)) caption += '\n' + pick(TAGS);
    if (!avoid || avoid.indexOf(caption) === -1) return caption;
  }
  return fill(pick(topicPool), person);
}

function buildComment(person, isQuestion) {
  const pool = isQuestion ? COMMENT_QUESTIONS : TOPICS[person.topic].comments.concat(COMMENT_POOL);
  return pick(pool) + (person.emoji && chance(0.35) ? ' ' + pick(EMOJI) : '');
}

/* أوقات النشاط: الناس بتكتب بالليل أكتر، وفيه هدوء الفجر */
function activityWeight(hour) {
  if (hour >= 21 || hour < 1) return 1;
  if (hour >= 18) return 0.85;
  if (hour >= 12) return 0.6;
  if (hour >= 7) return 0.45;
  return 0.18;
}

/* ---------------- أدوات داتابيز ---------------- */

function newId(prefix) {
  return prefix + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
}

async function randomUsers(count, night) {
  const rows = await query(
    `SELECT username FROM users WHERE is_admin = false ORDER BY random() LIMIT $1`,
    [Math.max(1, count)]
  );
  const names = rows.rows.map((row) => row.username);
  if (!night) return names;
  /* نص الليل: نفضّل الناس اللي شخصيتها ليلية */
  const nightNames = names.filter((name) => persona(name).night);
  return nightNames.length ? nightNames : names;
}

async function followersCount(username) {
  const rows = await query('SELECT count(*)::int AS n FROM follows WHERE target = $1', [username]);
  return Number(rows.rows[0] && rows.rows[0].n) || 0;
}

async function recentCaptions(limit) {
  const rows = await query('SELECT caption FROM posts ORDER BY created_at DESC LIMIT $1', [limit || 30]);
  return rows.rows.map((row) => row.caption).filter(Boolean);
}

async function displayNameOf(user) {
  const rows = await query('SELECT display_name FROM profiles WHERE username = $1', [user]);
  const name = rows.rows[0] && rows.rows[0].display_name;
  return name || String(user).replace(/_/g, ' ');
}

async function adminName() {
  const rows = await query('SELECT username FROM users WHERE is_admin = true ORDER BY joined ASC LIMIT 1');
  return (rows.rows[0] && rows.rows[0].username) || '';
}

/* الدور بيتاخد بـ UPDATE ذري، فطلب واحد بس بينجح كل دورة */
async function claimTurn() {
  const gap = between(MIN_GAP_MIN, MAX_GAP_MIN);
  const claimed = await query(
    `UPDATE meta SET value = (now() + ($1::int * interval '1 minute'))::text
     WHERE key = 'next_burst_at' AND value::timestamptz <= now()
     RETURNING value`,
    [gap]
  );
  return claimed.rowCount > 0;
}

function backdate(minutesAgo) {
  return new Date(Date.now() - minutesAgo * 60000);
}

/* ---------------- أجزاء النشاط ---------------- */

/* المنشور الجديد لازم يبقى أحدث من آخر منشور، وإلا هيختفي تحت القديم */
async function freshTimestamp() {
  const rows = await query('SELECT max(created_at) AS ts FROM posts');
  const latest = rows.rows[0] && rows.rows[0].ts ? new Date(rows.rows[0].ts).getTime() : 0;
  const minutesSince = Math.floor((Date.now() - latest) / 60000);
  const window = Math.max(0, Math.min(45, minutesSince - 1));
  return new Date(Date.now() - between(0, window) * 60000);
}

async function addPost(person, avoid) {
  const id = newId('p');
  const withPhoto = chance(0.42);
  const caption = buildCaption(person, avoid);
  const createdAt = await freshTimestamp();
  const inserted = await query(
    `INSERT INTO posts (id, username, src, caption, created_at)
     VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING RETURNING id`,
    [id, person.username, withPhoto ? pick(PHOTOS) : '', caption, createdAt]
  );
  if (inserted.rowCount === 0) return null;

  const fans = await followersCount(person.username);
  const likes = Math.min(MAX_LIKES_PER_POST, Math.round(fans * (0.05 + Math.random() * 0.2)) + between(2, 14));
  if (likes > 0) {
    await query(
      `INSERT INTO post_likes (post_id, username)
       SELECT $1, username FROM users WHERE username <> $2 ORDER BY random() LIMIT $3
       ON CONFLICT DO NOTHING`,
      [id, person.username, likes]
    );
  }

  const comments = chance(0.75) ? between(1, 3) : 0;
  if (comments) {
    const commenters = await randomUsers(comments);
    let minutes = between(0, 3);
    for (const commenter of commenters) {
      if (!commenter || commenter === person.username) continue;
      const who = persona(commenter);
      const asked = chance(0.25);
      const when = new Date(Math.min(Date.now() - 20000, createdAt.getTime() + minutes * 60000));
      await query(
        `INSERT INTO post_comments (post_id, username, body, created_at)
         VALUES ($1, $2, $3, $4)`,
        [id, commenter, buildComment(who, asked), when]
      );
      minutes += between(1, 4);
    }
    /* صاحب المنشور بيرد على أول واحد أحيانًا */
    if (chance(0.45)) {
      await query(
        `INSERT INTO post_comments (post_id, username, body, created_at)
         VALUES ($1, $2, $3, now() - ($4::int * interval '1 minute'))`,
        [id, person.username, pick(REPLIES), between(0, 4)]
      );
    }
  }

  return id;
}

async function touchExistingPost() {
  const rows = await query(
    `SELECT p.id, p.username FROM posts p
     WHERE p.created_at > now() - interval '8 hours'
     ORDER BY random() LIMIT 1`
  );
  const post = rows.rows[0];
  if (!post) return;
  const [fan] = await randomUsers(1);
  if (!fan || fan === post.username) return;
  const person = persona(fan);
  if (chance(0.5)) {
    await query(
      'INSERT INTO post_likes (post_id, username) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [post.id, fan]
    );
  } else {
    await query(
      'INSERT INTO post_comments (post_id, username, body) VALUES ($1, $2, $3)',
      [post.id, fan, buildComment(person, chance(0.3))]
    );
  }
}

/* البوتات بتتفاعل مع حساب صاحب الموقع عشان يبان إن فيه ناس حواليه */
async function touchAdminPost(admin) {
  if (!admin) return;
  const rows = await query(
    `SELECT id FROM posts WHERE username = $1 ORDER BY created_at DESC LIMIT 5`,
    [admin]
  );
  if (!rows.rowCount) return;
  const post = rows.rows[Math.floor(Math.random() * rows.rowCount)];
  const [fan] = await randomUsers(1);
  if (!fan) return;
  const person = persona(fan);

  if (chance(0.55)) {
    await query(
      'INSERT INTO post_likes (post_id, username) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [post.id, fan]
    );
    await query(
      `INSERT INTO notifications (id, username, from_user, type, body, post_id)
       VALUES ($1, $2, $3, 'like', $4, $5)`,
      [newId('n_'), admin, fan, (await displayNameOf(fan)) + ' أعجب بمنشورك', post.id]
    );
  } else {
    const text = buildComment(person, chance(0.4));
    await query(
      'INSERT INTO post_comments (post_id, username, body) VALUES ($1, $2, $3)',
      [post.id, fan, text]
    );
    await query(
      `INSERT INTO notifications (id, username, from_user, type, body, post_id)
       VALUES ($1, $2, $3, 'comment', $4, $5)`,
      [newId('n_'), admin, fan, (await displayNameOf(fan)) + ' رد: ' + text.slice(0, 60), post.id]
    );
  }
  await query(
    `DELETE FROM notifications WHERE id IN (
       SELECT id FROM notifications WHERE username = $1 ORDER BY created_at DESC, id DESC OFFSET 80
     )`,
    [admin]
  );
}

/* كل فترة حد جديد يتابع صاحب الموقع، ويوصله إشعار */
async function followAdmin(admin) {
  const [fan] = await randomUsers(1);
  if (!fan) return;
  const added = await query(
    'INSERT INTO follows (follower, target) VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING follower',
    [fan, admin]
  );
  if (!added.rowCount) return;
  await query(
    `INSERT INTO notifications (id, username, from_user, type, body)
     VALUES ($1, $2, $3, 'follow', $4)`,
    [newId('n_'), admin, fan, (await displayNameOf(fan)) + ' بدأ يتابعك']
  );
}

async function addFollows(count) {
  /* الانجذاب للناس المشهورة: نختار من الأكثر متابعة */
  const targets = await query(
    `SELECT target, count(*)::int AS n FROM follows GROUP BY target ORDER BY n DESC LIMIT 120`
  );
  const followers = await randomUsers(count);
  for (const follower of followers) {
    const target = targets.rowCount
      ? targets.rows[Math.floor(Math.random() * targets.rowCount)].target
      : (await randomUsers(1))[0];
    if (!follower || !target || follower === target) continue;
    await query(
      'INSERT INTO follows (follower, target) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [follower, target]
    );
  }
}

async function roomChat(admin) {
  const pair = chance(0.55) ? pick(ROOM_PAIRS) : null;
  const speakers = await randomUsers(2);
  if (!speakers.length) return;

  if (pair) {
    const [a, b] = speakers;
    const first = backdate(between(12, 40));
    const second = backdate(between(2, 10));
    await query(
      'INSERT INTO messages (id, from_user, to_user, body, created_at) VALUES ($1, $2, $3, $4, $5)',
      [newId('m'), a, ROOM, pair[0], first]
    );
    if (b && b !== a) {
      await query(
        'INSERT INTO messages (id, from_user, to_user, body, created_at) VALUES ($1, $2, $3, $4, $5)',
        [newId('m'), b, ROOM, pair[1], second]
      );
    }
    return;
  }

  const [who] = speakers;
  let line = pick(ROOM_LINES);
  if (admin && chance(0.18)) line = '@' + admin + ' ' + line;
  await query(
    'INSERT INTO messages (id, from_user, to_user, body, created_at) VALUES ($1, $2, $3, $4, $5)',
    [newId('m'), who, ROOM, line, backdate(between(1, 30))]
  );
}

async function addStory() {
  const [who] = await randomUsers(1);
  if (!who) return;
  await query(
    'INSERT INTO stories (id, username, src) VALUES ($1, $2, $3)',
    [newId('s'), who, pick(PHOTOS)]
  );
  await query(
    `DELETE FROM stories WHERE id IN (
       SELECT id FROM stories ORDER BY created_at DESC OFFSET $1
     )`,
    [MAX_STORIES]
  );
  await query(`DELETE FROM stories WHERE created_at < now() - interval '26 hours'`);
}

async function trim() {
  await query(
    `DELETE FROM posts WHERE id IN (
       SELECT id FROM posts ORDER BY created_at DESC, id DESC OFFSET $1
     )`,
    [MAX_POSTS]
  );
  await query(
    `DELETE FROM messages WHERE id IN (
       SELECT id FROM messages ORDER BY created_at DESC, id DESC OFFSET $1
     )`,
    [MAX_MESSAGES]
  );
}

/* بترجع true لو حصل نشاط في النداء ده */
async function spawnActivity() {
  const total = await query('SELECT count(*)::int AS n FROM users');
  if (total.rows[0].n < 10) return false;
  if (!(await claimTurn())) return false;

  const hour = new Date().getHours();
  const weight = activityWeight(hour);

  try {
    const avoid = await recentCaptions(30);
    const admin = await adminName();

    /* عدد المنشورات بيتغير حسب وقت اليوم */
    const wanted = Math.max(1, Math.round(MAX_POSTS_PER_BURST * weight));
    const posters = await randomUsers(between(1, wanted), hour >= 22 || hour < 4);
    for (const name of posters) {
      if (!name) continue;
      await addPost(persona(name), avoid);
    }

    if (chance(0.45)) await touchExistingPost();
    if (admin && chance(0.3)) await touchAdminPost(admin);
    if (chance(0.4)) await addFollows(between(1, 3));
    if (admin && chance(0.22)) await followAdmin(admin);
    if (chance(0.5 * weight + 0.15)) await roomChat(admin);
    if (chance(0.3)) await addStory();

    await trim();
    return true;
  } catch (err) {
    return false;
  }
}

module.exports = { spawnActivity, ROOM, persona, buildCaption };
