// ============================================================
// SoftWeb — نشاط الحسابات التجريبية (api/_bots.js)
// كل حساب ليه طبع ثابت في جدول personas: اهتمام، أسلوب كلام،
// ساعة نشاط مفضلة، نسبة الغلطات، وكام إيموجي بيستخدم.
// النشاط بييجي على دفعات مش منتظمة: في الهدوء (الفجر) الفجوة
// بتطول، وفي وقت الذروة بتقصر. البوست بياخد ردود مترابطة بين
// حسابين أو تلاتة، وإعجابات من متابعينه، ومتابعات في نفس الاهتمام.
// ============================================================

const { query, MAX_POSTS, MAX_MESSAGES } = require('./_db');

const ROOM = 'عام';
const MAX_STORIES = 60;
const MAX_POSTS_PER_BURST = 3;
const MAX_LIKES_PER_POST = 46;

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

/* الهاشتاج على قد الموضوع — مش أي هاشتاج على أي بوست */
const TOPIC_TAGS = {
  tech: ['#برمجة', '#كود', '#مشروع'],
  study: ['#دراسة', '#مذاكرة'],
  work: ['#شغل', '#فريلانس'],
  sport: ['#رياضة', '#جيم'],
  food: ['#أكل', '#طبخ'],
  travel: ['#سفر'],
  music: ['#موسيقى'],
  cinema: ['#أفلام'],
  design: ['#تصميم'],
  books: ['#كتب'],
  football: ['#كورة'],
  life: ['#يوميات']
};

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

const ROOM_LINES_EXTRA = [
  'حد جرب يشتغل على مشروع لوحده؟', 'النت عندي بيقطع كل شوية', 'أنا خلصت الشغل النهاردة بدري',
  'مين متابع ماتش النهاردة؟', 'قهوة تانية و بعدين نكمل', 'حد عنده فكرة نتقابل بيها؟',
  'أنا بذاكر ومحتاج حد يشجعني 😅', 'الجو النهاردة حر أوي', 'حد يعرف مكان كويس للشغل؟',
  'أنا لسه صاحي من ساعة', 'الويكند ده كان طويل', 'مين جرب يشتغل فريلانس؟',
  'أنا بحاول أتعلم حاجة جديدة', 'حد شاف آخر بوست في الخيط؟', 'الغرفة هادية النهاردة',
  'أنا موجود لو حد محتاج حاجة', 'ربنا يوفق الجميع', 'خلاص قربت أخلص المشروع',
  'أنا زهقت من المذاكرة', 'حد عنده ترشيح لكتاب؟', 'مين بيشتغل من البيت هنا؟',
  'أنا هقفل شوية وأرجع', 'الليل بقى طويل', 'هستنى المنشور الجاي', 'أنا من المنصورة'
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

/* ============================================================
   الحتة الجديدة: كلام بني آدم مش قوالب
   ============================================================ */

/* ردود قصيرة جدًا — ناس بتكتب كلمة وخلاص */
const MICRO_POSTS = [
  'تمام', 'الحمد لله', 'خلاص', 'مش عارف', 'يوم طويل', 'تعبت',
  'أخيرًا', 'بصراحة؟', 'مش فاهم حاجة', 'كله تمام', 'ربنا يستر',
  'بعدين بقى', 'يلا بينا', 'أنا خلصت', 'لسه فاضل حاجة', 'مفيش وقت'
];

/* ناس بتكتب براحتها — بوست طويل شوية */
const LONG_TAILS = [
  'بعد ما قعدت أفكر في الموضوع، لقيت إن المشكلة مش في الوقت، المشكلة في إني ببدأ كتير ومكملش',
  'الحاجة اللي اتعلمتها الأسبوع ده: مفيش حد بيعمل حاجة صح من أول مرة، ولا أنا',
  'كنت فاكر إن الشغل أكتر = نتيجة أكتر، طلع العكس تمامًا',
  'كل مرة بحاول أظبط يومي بخطة كبيرة، بفشل. المرة دي عملت حاجتين بس، ونجحت',
  'في حاجة واحدة ناقصة عندي: إني أقول لأ. لسه بتعلم',
  'الصبر مش هدوء، الصبر إنك تكمل وإنت عارف إن مفيش نتيجة قريبة',
  'أول مرة أفهم حاجة من غير ما حد يشرحها، الإحساس حلو أوي'
];

const ARABIZI = ['tbh', 'okay', 'anyway', 'بجد', 'يعني', 'على فكرة', 'بصراحة'];
const OPENERS = ['', '', '', 'يعني ', 'بصراحة ', 'والله ', 'خلاص ', 'أنا حاسس إن '];
const PUNCT = ['', '', '', '.', '!', '!!', '..', '...'];

/* كلمات بتتكتب غلط في الواقع — بنستبدل حرف بحرف قريب */
const SWAPS = [
  ['ة', 'ه'], ['أ', 'ا'], ['إ', 'ا'], ['ى', 'ي'], ['ئ', 'ي'], ['ؤ', 'و']
];

function hashOf(value) {
  let hash = 7;
  const text = String(value || '');
  for (let i = 0; i < text.length; i += 1) hash = (hash * 31 + text.charCodeAt(i)) % 1000003;
  return hash;
}

function randInt(min, max) {
  return min + Math.floor(Math.random() * (max - min + 1));
}

function chance(p) {
  return Math.random() < p;
}

function pick(list) {
  if (!list || !list.length) return '';
  return list[Math.floor(Math.random() * list.length)];
}

/* غلطة كتابة واقعية: حرف بيتنقل، حرف بيتشال، أو حرف مكرر */
function makeTypo(line) {
  const words = String(line).split(' ');
  const index = words.findIndex((w) => w.length > 3);
  if (index === -1) return line;
  const word = words[index];
  const kind = randInt(0, 3);
  let broken = word;
  if (kind === 0 && word.length > 4) {
    const at = randInt(1, word.length - 2);
    broken = word.slice(0, at) + word[at + 1] + word[at] + word.slice(at + 2);
  } else if (kind === 1 && word.length > 4) {
    const at = randInt(1, word.length - 2);
    broken = word.slice(0, at) + word.slice(at + 1);
  } else if (kind === 2) {
    const swap = SWAPS[randInt(0, SWAPS.length - 1)];
    broken = word.indexOf(swap[0]) !== -1 ? word.replace(swap[0], swap[1]) : word;
  } else {
    const at = randInt(1, word.length - 2);
    broken = word.slice(0, at + 1) + word[at] + word.slice(at + 1);
  }
  if (broken === word) return line;
  words[index] = broken;
  return words.join(' ');
}

/* أسلوب الشخص: طول، ترقيم، إيموجي، غلطات، عربي/إنجليزي */
const ENDS_EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]$/u;

function styleLine(base, person, kind) {
  let line = String(base || '').trim();
  if (!line) return line;

  const mention = line.charAt(0) === '@';
  const question = /[؟?]\s*$/.test(line);

  if (!mention && !question && kind === 'post' && person.verbosity === 2 && chance(0.3)) {
    line += '\n' + pick(LONG_TAILS);
  }

  const opener = pick(OPENERS);
  if (opener && !mention && kind === 'post' && chance(person.tone === 'playful' ? 0.3 : 0.15)) {
    line = opener + line.charAt(0) + line.slice(1);
  }

  if (!mention && !question && person.tone !== 'formal' && chance(0.12)) {
    line += ' ' + pick(ARABIZI);
  }

  if (!mention && person.typo > 0 && chance(person.typo)) line = makeTypo(line);

  if (person.tone === 'formal') {
    if (!/[.؟!]$/.test(line)) line += '.';
  } else if (!question && !ENDS_EMOJI.test(line) && !/\n/.test(line)) {
    line += pick(PUNCT);
  }

  if (person.emoji > 0 && chance(person.emoji === 2 ? 0.45 : 0.22)) {
    line += ' ' + pick(EMOJI);
  }

  return line;
}

/* الردود بتبقى على قد كلام صاحب البوست */
const KEYWORD_REPLIES = [
  { words: ['قهوة', 'كافيين'], lines: ['أنا كمان مش بعرف أبدأ يومي من غيرها', 'سادة ولا بلبن؟', 'أنا بقلل اليومين دول، بقت بتسهرني', 'أحلى حاجة في الصبح ☕'] },
  { words: ['شغل', 'فريلانس', 'عميل'], lines: ['ربنا يوفقك في الشغل', 'أنا بمر بنفس الحكاية مع العملاء', 'كتبت الاتفاق؟ ده أهم حاجة', 'الله يوسع عليك'] },
  { words: ['امتحان', 'مذاكرة', 'ذاكر', 'منهج'], lines: ['ربنا معاك في الامتحان', 'أنا لسه مفتحتش الكتاب 😅', 'قسّم المنهج على أيام، بيفرق', 'بالتوفيق، أنا كمان ورايا حاجة'] },
  { words: ['كود', 'بق', 'برمجة', 'مشروع'], lines: ['الغلطة دي بتحصل معايا كل مرة', 'أنا قعدت ساعتين على فاصلة قبل كده', 'شغل نظيف، كمل', 'بتستخدم إيه في الشغل؟'] },
  { words: ['جيم', 'تمرين', 'تمرين', 'رياضة'], lines: ['كمل يا بطل 💪', 'أنا وقفت أسبوع ومش قادر أرجع', 'الأكل أهم من التمرين بجد', 'بتمرن في البيت ولا الجيم؟'] },
  { words: ['أكل', 'وصفة', 'طبخ', 'مطبخ'], lines: ['ابعت الوصفة بقى', 'بالهنا والشفا', 'شكلها حلوة أوي', 'أنا بطبخ بس مش بحب أغسل 😅'] },
  { words: ['سفر', 'رحلة', 'مشوار'], lines: ['نفسي أروح المكان ده', 'الميزانية كانت كام؟', 'السفر لوحده تجربة تانية', 'خد صور كتير'] },
  { words: ['فيلم', 'مسلسل'], lines: ['اسمه إيه؟ عايز أشوفه', 'أنا شوفته، النهاية كانت غريبة', 'فيلم الويكند بتاعي لسه مش لاقي', 'ذوقك حلو'] },
  { words: ['كتاب', 'قراءة', 'بقرا'], lines: ['ترشح إيه بعد كده؟', 'أنا بحب أقرا قبل النوم', 'الكتاب ده في قائمتي', 'بقالي شهر مش قادر أخلص كتاب'] },
  { words: ['موسيقى', 'أغنية', 'لحن'], lines: ['ابعت اسم الأغنية', 'أنا بسمع نفس الحاجة عشر مرات', 'ذوقك حلو بجد', 'الموسيقى بتظبط اليوم'] },
  { words: ['كورة', 'ماتش', 'فريق'], lines: ['الماتش كان حلو النهاردة', 'أنا متفق معاك', 'التحكيم بيفرق والله', 'تشجيع من زمان، احترم'] },
  { words: ['تصميم', 'واجهة', 'ألوان'], lines: ['التفاصيل بتفرق 👌', 'أنا لسه بتعلم في الحتة دي', 'ابعت المصادر لو لقيت', 'بسيط أحسن من معقد'] },
  { words: ['موبايل', 'نت', 'واي فاي'], lines: ['النت عندي بيقفل كتير اليومين دول', 'نفس المشكلة', 'جرب تقفل الواي فاي وتفتحه', 'أنا كمان زهقت'] },
  { words: ['نوم', 'سهر', 'تعبت'], lines: ['نمت بدري امبارح والفرق كبير', 'أنا سهران لـ ٣ كل يوم', 'خد يوم راحة', 'الجسم بيقول كفاية'] }
];

function keywordReplies(caption) {
  const text = String(caption || '');
  const hits = KEYWORD_REPLIES.filter((entry) => entry.words.some((word) => text.indexOf(word) !== -1));
  if (!hits.length) return [];
  return pick(hits).lines;
}

/* ============================================================
   شخصيات من الداتابيز (جدول personas) — كل حساب ليه طبع ثابت
   ============================================================ */

const PERSONA_FIELDS = 'p.username, p.topic, p.activity, p.peak, p.tone, p.verbosity, p.typo, p.emoji, p.off_day';

const TONES = ['casual', 'casual', 'casual', 'playful', 'dry', 'formal'];
const ACTIVITY_WEIGHT = [0, 1, 3, 6];

/* لو الحساب مش موجود في جدول الشخصيات، بنبني طبع ثابت من الاسم */
function personaFromName(username) {
  const hash = hashOf(username);
  return {
    username: username,
    topic: TOPIC_KEYS[hash % TOPIC_KEYS.length],
    activity: hash % 10 < 4 ? 0 : hash % 10 < 7 ? 1 : hash % 10 < 9 ? 2 : 3,
    peak: hash % 24,
    tone: TONES[hash % TONES.length],
    verbosity: hash % 3,
    typo: hash % 5 === 0 ? 0.22 : hash % 3 === 0 ? 0.08 : 0,
    emoji: hash % 4 === 0 ? 0 : hash % 3 === 0 ? 2 : 1,
    off: hash % 11 === 0 ? hash % 7 : -1,
    city: pick(CITIES),
    tool: pick(TOOLS)
  };
}

function personaFromRow(row) {
  return {
    username: row.username,
    topic: row.topic || 'life',
    activity: Number(row.activity) || 0,
    peak: Number(row.peak) || 20,
    tone: row.tone || 'casual',
    verbosity: Number(row.verbosity) || 1,
    typo: Number(row.typo) || 0,
    emoji: Number(row.emoji) || 0,
    off: row.off_day == null ? -1 : Number(row.off_day),
    city: pick(CITIES),
    tool: pick(TOOLS)
  };
}

async function personaOf(username) {
  if (!username) return null;
  const rows = await query(`SELECT ${PERSONA_FIELDS} FROM personas p WHERE p.username = $1`, [username]);
  if (rows.rowCount) return personaFromRow(rows.rows[0]);
  return personaFromName(username);
}

/* عيّنة واحدة كبيرة من الحسابات، وبنختار منها في الكود —
   استعلام واحد بدل عشر استعلامات صغيرة في كل دفعة نشاط */
async function drawPeople(count, exclude) {
  const rows = await query(
    `SELECT ${PERSONA_FIELDS} FROM personas p
     WHERE ($1 = '' OR p.username <> $1)
     ORDER BY random() LIMIT $2`,
    [exclude || '', Math.max(1, count)]
  );
  return rows.rows.map(personaFromRow);
}

function weightedPick(people) {
  const pool = (people || []).filter((person) => ACTIVITY_WEIGHT[person.activity] > 0);
  if (!pool.length) return null;
  let total = 0;
  for (const person of pool) total += ACTIVITY_WEIGHT[person.activity];
  let roll = Math.random() * total;
  for (const person of pool) {
    roll -= ACTIVITY_WEIGHT[person.activity];
    if (roll <= 0) return person;
  }
  return pool[pool.length - 1];
}

/* اختيار من العيّنة: بفلتر نشاط/موضوع، والاختيار مش متساوي */
function pickFromPool(people, opts) {
  const options = opts || {};
  const minActivity = options.minActivity == null ? 0 : options.minActivity;
  const exclude = options.exclude || '';
  const used = options.used || null;
  let pool = (people || []).filter((person) => person.activity >= minActivity && person.username !== exclude);
  if (options.topic) {
    const same = pool.filter((person) => person.topic === options.topic);
    if (same.length) pool = same;
  }
  if (used && used.length) {
    const fresh = pool.filter((person) => used.indexOf(person.username) === -1);
    if (fresh.length) pool = fresh;
  }
  return weightedPick(pool);
}

/* ---------------- أوقات النشاط ---------------- */

/* منحنى اليوم: الناس بتكتب بالليل، والفجر هادي */
function hourWeight(hour) {
  const curve = [0.10, 0.05, 0.03, 0.03, 0.05, 0.12, 0.25, 0.40, 0.45, 0.40, 0.38, 0.40,
    0.45, 0.50, 0.45, 0.40, 0.45, 0.55, 0.70, 0.85, 0.95, 1.00, 0.95, 0.55];
  return curve[hour % 24];
}

/* كل واحد ليه ساعة مفضلة — ناس صبحية وناس ليلية */
function personActivityNow(person, hour) {
  const distance = Math.min(Math.abs(hour - person.peak), 24 - Math.abs(hour - person.peak));
  const own = Math.max(0.05, 1 - distance / 8);
  return own * hourWeight(hour);
}

/* الجمعة والسبت نشاط أعلى في مصر، والأحد بداية الأسبوع */
function dayFactor(date) {
  const day = date.getDay();
  if (day === 5) return 1.25;
  if (day === 6) return 1.15;
  if (day === 0) return 0.95;
  if (day === 1) return 0.9;
  return 1;
}

function isOffToday(person, date) {
  return person.off >= 0 && person.off === date.getDay();
}

/* ---------------- أدوات ---------------- */

function newId(prefix) {
  return prefix + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
}

function backdate(minutesAgo) {
  return new Date(Date.now() - minutesAgo * 60000);
}

function fill(text, person) {
  return String(text)
    .replace('{city}', person.city)
    .replace('{tool}', person.tool)
    .replace('{food}', pick(FOODS));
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

async function recentCaptions(limit) {
  const rows = await query('SELECT caption FROM posts ORDER BY created_at DESC LIMIT $1', [limit || 30]);
  return rows.rows.map((row) => row.caption).filter(Boolean);
}

/* الدور بيتاخد بـ UPDATE ذري، فطلب واحد بس بينجح كل دورة */
async function claimTurn(gapMinutes) {
  const claimed = await query(
    `UPDATE meta SET value = (now() + ($1::int * interval '1 minute'))::text
     WHERE key = 'next_burst_at' AND value::timestamptz <= now()
     RETURNING value`,
    [Math.max(6, Math.round(gapMinutes))]
  );
  return claimed.rowCount > 0;
}

/* المنشور الجديد لازم يبقى أحدث من آخر منشور، وإلا هيختفي تحت القديم */
async function freshTimestamp() {
  const rows = await query('SELECT max(created_at) AS ts FROM posts');
  const latest = rows.rows[0] && rows.rows[0].ts ? new Date(rows.rows[0].ts).getTime() : 0;
  const minutesSince = Math.floor((Date.now() - latest) / 60000);
  const window = Math.max(0, Math.min(40, minutesSince - 1));
  return new Date(Date.now() - randInt(0, window) * 60000);
}

/* ---------------- كلام ---------------- */

function buildCaption(person, avoid) {
  const topicPool = (TOPICS[person.topic] || TOPICS.life).posts;
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const roll = Math.random();
    let base;
    if (roll < 0.2) base = pick(MICRO_POSTS);
    else if (roll < 0.45) base = fill(pick(GENERIC_POSTS), person);
    else base = fill(pick(topicPool), person);

    let caption = styleLine(base, person, base.length < 12 ? 'micro' : 'post');
    if (person.verbosity >= 1 && chance(0.22)) caption += ' ' + pick(QUESTIONS);
    if (chance(0.18)) caption += '\n' + pick(TOPIC_TAGS[person.topic] || TAGS);
    if (!avoid || avoid.indexOf(caption) === -1) return caption;
  }
  return styleLine(fill(pick(topicPool), person), person, 'post');
}

/* الرد بيمشي على موضوع البوست، مش على موضوع اللي بيرد */
function buildComment(person, caption, postTopic) {
  const targeted = keywordReplies(caption);
  const topicPool = (postTopic && TOPICS[postTopic]) ? TOPICS[postTopic].comments : [];
  const pool = targeted.length
    ? targeted.concat(targeted, topicPool, COMMENT_POOL)
    : topicPool.concat(COMMENT_POOL);
  return styleLine(pick(pool), person, 'comment');
}

/* ============================================================
   محادثة بين الناس: رد على كلام اللي قبله، مش قوالب منفصلة
   ============================================================ */

const ANSWER_POOL = [
  'أيوه، جرّبتها كذا مرة', 'بدأت بحاجة صغيرة وكمّلت', 'أول مرة كانت صعبة، بعدها بقى عادي',
  'على حسب اليوم، ساعات بخلص بسرعة', 'سألت حد خبير وقالي نفس الكلام', 'السر إنك تبدأ وخلاص',
  'مش محتاجة أكتر من ربع ساعة في اليوم', 'عملتها في البيت، مش محتاج حاجة غريبة',
  'جربتها امبارح وطلعت أسهل من اللي كنت فاكره', 'الحكاية كلها ترتيب وقت'
];
const FOLLOWUP_POOL = [
  'وإنت عملتها إزاي؟', 'طيب النتيجة كانت إيه؟', 'بتعمل كده كل يوم؟',
  'فيه حاجة ناقصة؟', 'ومع الوقت بقى أسهل؟', 'ينفع تشرح أكتر؟'
];
const THANKS_POOL = ['شكرًا يا صاحبي 🙏', 'تسلم، ده يشجع', 'ربنا يخليك', 'حبيبي، كلامك حلو'];
const AGREE_POOL = ['أيوه بالظبط', 'ده اللي بقوله', 'متفق معاك جدًا', 'كلامك صح', 'معاك في دي'];
const DISAGREE_POOL = ['أنا شايف العكس', 'مش متأكد من ده بصراحة', 'ممكن، بس التجربة عندي مختلفة', 'بتهزر؟ 😅'];
const JOKE_POOL = ['ضحكت 😂', 'ده حصل معايا برضه', 'حلوة دي', 'الله يسامحك 😂'];
const SUPPORT_POOL = ['ربنا يوفقك', 'هتعدي، كمل', 'إنت أقرب مما تتخيل', 'خدها واحدة واحدة', 'أنا مريت بنفس المرحلة'];

const QUESTION_HINTS = ['إزاي', 'ازاي', 'فين', 'إيه', 'ايه', 'مين', 'ليه', 'امتى', 'كام', 'هل', 'بتعمل', 'جربت'];

function looksLikeQuestion(line) {
  const value = String(line || '');
  return /[؟?]\s*$/.test(value) || QUESTION_HINTS.some((word) => value.indexOf(word) !== -1);
}

/* بيرد على كلام حد تاني: الإجابة على قد السؤال، والطبع بيدخل في الصياغة */
function replyToLine(parentBody, parentUser, person) {
  const body = String(parentBody || '');
  let pool;
  if (looksLikeQuestion(body)) {
    /* سؤال بياخد إجابة، وأحياناً سؤال راجع */
    pool = chance(0.72) ? ANSWER_POOL : FOLLOWUP_POOL;
  } else if (/شكر|تسلم|ربنا يخليك/.test(body)) {
    pool = THANKS_POOL;
  } else if (/تعبت|زهقت|مش قادر|صعب|مضايق|امتحان/.test(body)) {
    pool = SUPPORT_POOL;
  } else if (/غلط|مش متفق|بس أنا|بتهزر/.test(body)) {
    pool = DISAGREE_POOL;
  } else if (/😂|😅/.test(body)) {
    pool = JOKE_POOL;
  } else {
    /* كلام عادي: اتفاق، تعليق، أو سؤال بيكمل الكلام */
    const pickRoll = randInt(0, 9);
    pool = pickRoll < 4 ? AGREE_POOL : pickRoll < 7 ? COMMENT_POOL : FOLLOWUP_POOL;
  }
  let line = pick(pool);
  if (parentUser && chance(0.42)) line = '@' + parentUser + ' ' + line;
  return styleLine(line, person, 'comment');
}

/* ---------------- أجزاء النشاط ---------------- */

async function addLikes(postId, author, people) {
  const rows = await query(
    `SELECT u.followers_count::int AS fans,
            COALESCE((SELECT array_agg(x.f) FROM (SELECT follower AS f FROM follows WHERE target = $1 ORDER BY random() LIMIT $2) x), '{}') AS fans_list
     FROM users u WHERE u.username = $1`,
    [author, MAX_LIKES_PER_POST]
  );
  const fans = Number(rows.rows[0] && rows.rows[0].fans) || 0;
  const fanList = (rows.rows[0] && rows.rows[0].fans_list) || [];
  const wanted = Math.min(MAX_LIKES_PER_POST, Math.round(fans * 0.09) + randInt(1, 7));
  const names = fanList.slice(0, wanted);
  while (names.length < wanted) {
    const extra = pickFromPool(people, { exclude: author });
    if (!extra || names.indexOf(extra.username) !== -1) break;
    names.push(extra.username);
  }
  if (!names.length) return;
  await query(
    `INSERT INTO post_likes (post_id, username)
     SELECT $1, name FROM unnest($2::text[]) AS name
     ON CONFLICT DO NOTHING`,
    [postId, names.filter((name) => name !== author)]
  );
}

/* سلسلة ردود: حد يعلّق، حد تاني يرد عليه، والأول يرد، وصاحب البوست يدخل،
   وحد تالت يشارك — كلام مترابط مش كومنتات منفصلة */
async function addThread(postId, author, caption, createdAt, people, owner) {
  const postTopic = owner ? owner.topic : '';
  const used = [];
  const speakers = [];
  const wanted = chance(0.18) ? 3 : 2;
  for (let i = 0; i < wanted; i += 1) {
    const person = pickFromPool(people, { minActivity: 1, exclude: author, used: used });
    if (!person) break;
    used.push(person.username);
    speakers.push(person);
  }
  if (!speakers.length) return;

  const turns = [];
  let minutes = randInt(1, 8);
  const say = (person, body, parent) => {
    turns.push({
      user: person.username,
      body: body,
      parent: parent,
      at: new Date(Math.min(Date.now() - 12000, createdAt.getTime() + minutes * 60000))
    });
    minutes += randInt(1, 6);
  };
  const lastTurnOf = (username) => {
    for (let i = turns.length - 1; i >= 0; i -= 1) if (turns[i].user === username) return i;
    return -1;
  };

  const first = speakers[0];
  say(first, buildComment(first, caption, postTopic), -1);

  const second = speakers[1];
  if (second) {
    say(second, replyToLine(turns[0].body, first.username, second), 0);
    if (chance(0.6)) {
      const back = lastTurnOf(second.username);
      say(first, replyToLine(turns[back].body, second.username, first), back);
    }
  }

  /* صاحب البوست بيدخل الكلام */
  if (owner && chance(0.5)) {
    const target = turns.length > 1 ? randInt(0, turns.length - 1) : 0;
    const line = chance(0.4) ? '@' + turns[target].user + ' ' + pick(REPLIES) : pick(REPLIES);
    say(owner, styleLine(line, owner, 'comment'), target);
  }

  /* حد تالت يشارك، ساعات برد على واحد منهم */
  const third = speakers[2];
  if (third) {
    if (chance(0.45) && turns.length) {
      const target = randInt(0, turns.length - 1);
      say(third, replyToLine(turns[target].body, turns[target].user, third), target);
    } else {
      say(third, buildComment(third, caption, postTopic), -1);
    }
  }

  /* لفّة كلام زيادة بين اتنين */
  if (turns.length >= 2 && chance(0.3)) {
    const speaker = pick(speakers);
    const target = turns.length - 1;
    say(speaker, replyToLine(turns[target].body, turns[target].user, speaker), target);
  }

  /* غلطة وبعدها تصحيح */
  if (chance(0.08) && turns.length) {
    const last = turns[turns.length - 1];
    const person = speakers.find((p) => p.username === last.user) || first;
    turns.push({
      user: last.user,
      body: styleLine('*قصدي ' + pick(COMMENT_POOL), person, 'comment'),
      parent: turns.length - 1,
      at: new Date(Date.now() - randInt(5, 40) * 1000)
    });
  }

  const inserted = await query(
    `INSERT INTO post_comments (post_id, username, body, created_at)
     SELECT * FROM unnest($1::text[], $2::text[], $3::text[], $4::timestamptz[])
     RETURNING id`,
    [turns.map((t) => postId), turns.map((t) => t.user), turns.map((t) => t.body), turns.map((t) => t.at)]
  );
  const ids = inserted.rows.map((row) => Number(row.id));
  const links = [];
  turns.forEach((turn, index) => {
    if (turn.parent >= 0 && ids[index] && ids[turn.parent]) {
      links.push([ids[index], ids[turn.parent], turns[turn.parent].user]);
    }
  });
  if (links.length) {
    await query(
      `UPDATE post_comments c SET reply_to = v.parent_id, reply_user = v.parent_user
       FROM (SELECT unnest($1::bigint[]) AS id, unnest($2::bigint[]) AS parent_id, unnest($3::text[]) AS parent_user) v
       WHERE c.id = v.id`,
      [links.map((l) => l[0]), links.map((l) => l[1]), links.map((l) => l[2])]
    );
  }
}

async function addPost(person, avoid, people) {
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

  await addLikes(id, person.username, people);
  if (chance(0.78)) await addThread(id, person.username, caption, createdAt, people, person);
  return { id: id, caption: caption };
}

/* حد بيرجع لبوست قديم ويعمل لايك أو يعلّق */
async function touchExistingPost(people) {
  const rows = await query(
    `SELECT p.id, p.username, p.caption FROM posts p
     WHERE p.created_at > now() - interval '10 hours'
     ORDER BY random() LIMIT 1`
  );
  const post = rows.rows[0];
  if (!post) return;
  const fan = pickFromPool(people, { exclude: post.username });
  if (!fan) return;
  if (chance(0.55)) {
    await query(
      'INSERT INTO post_likes (post_id, username) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [post.id, fan.username]
    );
  } else {
    /* ساعات بيرد على آخر رد في البوست، مش على البوست نفسه */
    const last = await query(
      'SELECT id, username, body FROM post_comments WHERE post_id = $1 ORDER BY created_at DESC, id DESC LIMIT 1',
      [post.id]
    );
    const parent = last.rows[0];
    if (parent && parent.username !== fan.username && chance(0.55)) {
      await query(
        'INSERT INTO post_comments (post_id, username, body, reply_to, reply_user) VALUES ($1, $2, $3, $4, $5)',
        [post.id, fan.username, replyToLine(parent.body, parent.username, fan), parent.id, parent.username]
      );
    } else {
      await query(
        'INSERT INTO post_comments (post_id, username, body) VALUES ($1, $2, $3)',
        [post.id, fan.username, buildComment(fan, post.caption, (await personaOf(post.username) || {}).topic)]
      );
    }
  }
}

/* البوتات بتتفاعل مع حساب صاحب الموقع عشان يبان إن فيه ناس حواليه */
async function touchAdminPost(admin, people) {
  if (!admin) return;
  const rows = await query(
    'SELECT id, caption FROM posts WHERE username = $1 ORDER BY created_at DESC LIMIT 6',
    [admin]
  );
  if (!rows.rowCount) return;
  const post = rows.rows[randInt(0, rows.rowCount - 1)];
  const fan = pickFromPool(people, { minActivity: 1 });
  if (!fan) return;
  const name = await displayNameOf(fan.username);

  if (chance(0.5)) {
    await query(
      'INSERT INTO post_likes (post_id, username) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [post.id, fan.username]
    );
    await query(
      `INSERT INTO notifications (id, username, from_user, type, body, post_id)
       VALUES ($1, $2, $3, 'like', $4, $5)`,
      [newId('n_'), admin, fan.username, name + ' أعجب بمنشورك', post.id]
    );
  } else {
    const body = buildComment(fan, post.caption, '');
    await query(
      'INSERT INTO post_comments (post_id, username, body) VALUES ($1, $2, $3)',
      [post.id, fan.username, body]
    );
    await query(
      `INSERT INTO notifications (id, username, from_user, type, body, post_id)
       VALUES ($1, $2, $3, 'comment', $4, $5)`,
      [newId('n_'), admin, fan.username, name + ' رد: ' + body.slice(0, 60), post.id]
    );
  }
  await query(
    `DELETE FROM notifications WHERE id IN (
       SELECT id FROM notifications WHERE username = $1 ORDER BY created_at DESC, id DESC OFFSET 80
     )`,
    [admin]
  );
}

/* متابعات: الناس بتتابع اللي شبهها، وحد يرد المتابعة */
async function addFollows(people, count) {
  const edges = [];
  const used = [];
  for (let i = 0; i < count; i += 1) {
    const giver = pickFromPool(people, { used: used });
    if (!giver) break;
    used.push(giver.username);
    const mate = pickFromPool(people, { topic: giver.topic, exclude: giver.username });
    const target = mate || pickFromPool(people, { exclude: giver.username });
    if (!target || target.username === giver.username) continue;
    edges.push([giver.username, target.username]);
    if (chance(0.3)) edges.push([target.username, giver.username]);
  }
  if (!edges.length) return;
  await query(
    `INSERT INTO follows (follower, target) SELECT * FROM unnest($1::text[], $2::text[]) ON CONFLICT DO NOTHING`,
    [edges.map((edge) => edge[0]), edges.map((edge) => edge[1])]
  );
}

async function followAdmin(admin, people) {
  if (!admin) return;
  const fan = pickFromPool(people, {});
  if (!fan) return;
  const added = await query(
    'INSERT INTO follows (follower, target) VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING follower',
    [fan.username, admin]
  );
  if (!added.rowCount) return;
  await query(
    `INSERT INTO notifications (id, username, from_user, type, body)
     VALUES ($1, $2, $3, 'follow', $4)`,
    [newId('n_'), admin, fan.username, (await displayNameOf(fan.username)) + ' بدأ يتابعك']
  );
}

/* بنشوف آخر رسايل الغرفة عشان منكررش نفس الجملة */
async function recentRoomLines() {
  const rows = await query(
    `SELECT body FROM messages WHERE to_user = $1 ORDER BY created_at DESC, id DESC LIMIT 20`,
    [ROOM]
  );
  return rows.rows.map((row) => row.body);
}

async function roomChat(admin, people) {
  const used = [];
  const first = pickFromPool(people, { minActivity: 1, used: used });
  if (!first) return;
  used.push(first.username);

  const recent = await recentRoomLines();
  const fresh = ROOM_LINES.concat(ROOM_LINES_EXTRA).filter((line) => recent.indexOf(line) === -1);
  let opener = fresh.length ? pick(fresh) : pick(ROOM_LINES_EXTRA);
  if (admin && chance(0.12)) opener = '@' + admin + ' ' + opener;

  const rows = [];
  let minutes = randInt(16, 42);
  rows.push([newId('m'), first.username, ROOM, styleLine(opener, first, 'room'), backdate(minutes)]);

  /* اللي بعده بيرد على كلامه، وبعدهم حد تالت يدخل — الغرفة بتبقى حوار */
  let prevUser = first.username;
  let prevBody = rows[0][3];
  const replies = chance(0.62) ? randInt(2, 3) : 1;
  for (let i = 0; i < replies; i += 1) {
    const speaker = pickFromPool(people, { minActivity: 1, exclude: prevUser, used: used.length >= 3 ? [] : used });
    if (!speaker) break;
    used.push(speaker.username);
    minutes = Math.max(1, minutes - randInt(2, 9));
    const body = replyToLine(prevBody, prevUser, speaker);
    rows.push([newId('m'), speaker.username, ROOM, body, backdate(minutes)]);
    prevUser = speaker.username;
    prevBody = body;
  }

  await query(
    `INSERT INTO messages (id, from_user, to_user, body, created_at)
     SELECT * FROM unnest($1::text[], $2::text[], $3::text[], $4::text[], $5::timestamptz[])`,
    [rows.map((row) => row[0]), rows.map((row) => row[1]), rows.map((row) => row[2]), rows.map((row) => row[3]), rows.map((row) => row[4])]
  );
}

async function addStory(people) {
  const who = pickFromPool(people, { minActivity: 1 });
  if (!who) return;
  await query(
    `WITH ins AS (
       INSERT INTO stories (id, username, src) VALUES ($1, $2, $3)
     ), trim_old AS (
       DELETE FROM stories WHERE id IN (SELECT id FROM stories ORDER BY created_at DESC OFFSET $4)
     )
     DELETE FROM stories WHERE created_at < now() - interval '26 hours'`,
    [newId('s'), who.username, pick(PHOTOS), MAX_STORIES]
  );
}

async function trim() {
  await query(
    `DELETE FROM posts WHERE id IN (SELECT id FROM posts ORDER BY created_at DESC, id DESC OFFSET ${MAX_POSTS});
     DELETE FROM messages WHERE id IN (SELECT id FROM messages ORDER BY created_at DESC, id DESC OFFSET ${MAX_MESSAGES});`
  );
}

/* ============================================================
   الدورة: كل فترة حد بياخد الدور ويولّد دفعة نشاط صغيرة
   ============================================================ */

function burstGapMinutes(weight) {
  const base = randInt(26, 48);
  const gap = base / Math.max(0.12, weight);
  return Math.max(10, Math.min(230, Math.round(gap)));
}

async function spawnActivity() {
  const now = new Date();
  const hour = now.getHours();
  const weight = Math.max(0.06, hourWeight(hour) * dayFactor(now));

  /* الدور بيتاخد قبل الشغل، والفجوة بتطول في الهدوء */
  if (!(await claimTurn(burstGapMinutes(weight)))) return false;

  try {
    const results = await Promise.all([recentCaptions(30), adminName(), drawPeople(60)]);
    const avoid = results[0];
    const admin = results[1];
    const people = results[2];
    if (!people.length) return false;

    const wanted = Math.max(1, Math.round(MAX_POSTS_PER_BURST * weight));
    const posted = [];
    const used = [];
    for (let i = 0; i < wanted; i += 1) {
      const person = pickFromPool(people, { minActivity: 1, used: used });
      if (!person || isOffToday(person, now)) continue;
      used.push(person.username);
      const result = await addPost(person, avoid, people);
      if (result) {
        posted.push(result);
        avoid.push(result.caption);
      }
    }

    /* نفس الشخص بيكمل فكرته ببوست تاني بعد شوية */
    if (posted.length && chance(0.18)) {
      const again = pickFromPool(people, { minActivity: 1, used: used });
      if (again && !isOffToday(again, now)) await addPost(again, avoid, people);
    }

    /* بوست اتحذف بعد دقايق — غلطة حد */
    if (posted.length && chance(0.05)) {
      await query('DELETE FROM posts WHERE id = $1', [posted[0].id]);
    }

    const extras = [];
    if (chance(0.5 * weight + 0.2)) extras.push(touchExistingPost(people));
    if (admin && chance(0.3)) extras.push(touchAdminPost(admin, people));
    if (chance(0.35)) extras.push(addFollows(people, randInt(1, 3)));
    if (admin && chance(0.2)) extras.push(followAdmin(admin, people));
    if (chance(0.55 * weight + 0.1)) extras.push(roomChat(admin, people));
    if (chance(0.3)) extras.push(addStory(people));
    if (extras.length) await Promise.all(extras);

    await trim();
    return true;
  } catch (err) {
    return false;
  }
}

module.exports = { spawnActivity, ROOM, personaOf, buildCaption };
