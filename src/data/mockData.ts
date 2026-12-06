import {
  FamilyMember,
  UserProfile,
  Memory,
  HealthEvent,
  ExpenseItem,
  RecipeItem,
  ShoppingItem,
  SavedItem,
  WirdItem,
  GrowthRecord,
  VaccineRecord,
  ChatMessage,
  RelativeMember,
  CustomMemoryType,
  PrayerSettings,
  RamadanProgramItem
} from '../types';

// Clean default user profile (no demo people)
export const seedUsers: UserProfile[] = [
  { id: 'usr-default', name: 'حساب العيلة', role: 'أب', avatar: '🏡', isCurrent: true }
];

// All demo data removed — app starts clean for the user's real family data
export const seedMembers: FamilyMember[] = [];
export const seedMemories: Memory[] = [];
export const seedGrowthRecords: GrowthRecord[] = [];
export const seedVaccines: VaccineRecord[] = [];
export const seedEvents: HealthEvent[] = [];
export const seedExpenses: ExpenseItem[] = [];
export const seedRecipes: RecipeItem[] = [];
export const seedShopping: ShoppingItem[] = [];
export const seedSaved: SavedItem[] = [];
export const seedWirds: WirdItem[] = [];
export const seedChatMessages: ChatMessage[] = [];
export const seedRelatives: RelativeMember[] = [];

// Built-in default memory types (users can also add unlimited custom types with icons)
export const DEFAULT_MEMORY_TYPES: CustomMemoryType[] = [
  { id: 'first-step', label: 'أول خطوة', icon: '👣' },
  { id: 'first-word', label: 'أول كلمة', icon: '💬' },
  { id: 'first-tooth', label: 'أول سن', icon: '🦷' },
  { id: 'birthday', label: 'عيد ميلاد', icon: '🎂' },
  { id: 'school', label: 'أول يوم مدرسة', icon: '🎒' },
  { id: 'photo', label: 'صورة حلوة', icon: '📸' },
  { id: 'other', label: 'ذكرى أخرى', icon: '✨' }
];

export const MEMORY_ICON_SUGGESTIONS: string[] = [
  '✈️', '🎓', '🏡', '🎉', '🏆', '🌊', '🚗', '🎁',
  '🕌', '❤️', '🌟', '⚽', '🎨', '🎵', '🌙', '💐',
  '🍰', '🧸', '📚', '🏅', '🍼', '🚲', '🏕️', '🤲'
];

// Syrian Cities ONLY
export const cityCoords: Record<string, { name: string; lat: number; lon: number }> = {
  damascus: { name: 'دمشق', lat: 33.5138, lon: 36.2765 },
  rif_damascus: { name: 'ريف دمشق', lat: 33.5167, lon: 36.3833 },
  aleppo: { name: 'حلب', lat: 36.2021, lon: 37.1343 },
  homs: { name: 'حمص', lat: 34.7324, lon: 36.7137 },
  hama: { name: 'حماة', lat: 35.1318, lon: 36.7578 },
  latakia: { name: 'اللاذقية', lat: 35.5139, lon: 35.7859 },
  tartus: { name: 'طرطوس', lat: 34.8890, lon: 35.8866 },
  idlib: { name: 'إدلب', lat: 35.9306, lon: 36.6339 },
  daraa: { name: 'درعا', lat: 32.6189, lon: 36.1021 },
  sweida: { name: 'السويداء', lat: 32.7089, lon: 36.5695 },
  quneitra: { name: 'القنيطرة', lat: 33.1256, lon: 35.8246 },
  deir_ez_zor: { name: 'دير الزور', lat: 35.3359, lon: 40.1408 },
  raqqa: { name: 'الرقة', lat: 35.9500, lon: 39.0094 },
  hasakah: { name: 'الحسكة', lat: 36.5072, lon: 40.7485 },
  qamishli: { name: 'القامشلي', lat: 37.0522, lon: 41.2314 }
};

// Prayer Calculation Methods (AlAdhan API standard method IDs)
export const PRAYER_CALCULATION_METHODS: Array<{ id: number; name: string; desc: string }> = [
  { id: 3, name: 'رابطة العالم الإسلامي (المعتمد في بلاد الشام)', desc: 'الفجر 18° · العشاء 17°' },
  { id: 4, name: 'تقويم أم القرى — مكة المكرمة', desc: 'الفجر 18.5° · العشاء 90 دقيقة بعد المغرب' },
  { id: 5, name: 'الهيئة المصرية العامة للمساحة', desc: 'الفجر 19.5° · العشاء 17.5°' },
  { id: 23, name: 'وزارة الأوقاف الأردنية / الشام', desc: 'الفجر 18° · العشاء 18°' },
  { id: 1, name: 'جامعة العلوم الإسلامية — كراتشي', desc: 'الفجر 18° · العشاء 18°' },
  { id: 2, name: 'الجمعية الإسلامية لأمريكا الشمالية (ISNA)', desc: 'الفجر 15° · العشاء 15°' },
  { id: 9, name: 'الكويت', desc: 'الفجر 18° · العشاء 17.5°' },
  { id: 10, name: 'قطر', desc: 'الفجر 18° · العشاء 90 دقيقة بعد المغرب' },
  { id: 16, name: 'دبي', desc: 'الفجر 18.2° · العشاء 18.2°' },
  { id: 13, name: 'رئاسة الشؤون الدينية التركية (ديانت)', desc: 'الفجر 18° · العشاء 17°' }
];

export const DEFAULT_PRAYER_SETTINGS: PrayerSettings = {
  method: 3,
  asrSchool: 0,
  lastThirdMethod: 'maghrib_to_fajr',
  offsets: {
    Fajr: 0,
    Sunrise: 0,
    Dhuhr: 0,
    Asr: 0,
    Maghrib: 0,
    Isha: 0
  },
  hijriAdjustment: 0
};

export const adhkarData = {
  morning: [
    { text: 'أَصْبَحْنَا وَأَصْبَحَ المُلْكُ لِلَّهِ، والحَمْدُ لِلَّهِ، لا إلهَ إلَّا اللهُ وَحْدَهُ لا شَريكَ لَهُ.', count: 'مرة' },
    { text: 'اللَّهُمَّ بِكَ أَصْبَحْنَا، وَبِكَ أَمْسَيْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ النُّشُورُ.', count: 'مرة' },
    { text: 'سُبْحَانَ اللهِ وَبِحَمْدِهِ.', count: '١٠٠ مرة' },
    { text: 'لا إلهَ إلَّا اللهُ وَحْدَهُ لا شَريكَ لَهُ، لَهُ المُلْكُ وَلَهُ الحَمْدُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَديرٌ.', count: '١٠ مرات' },
    { text: 'اللَّهُمَّ عَافِنِي فِي بَدَنِي، اللَّهُمَّ عَافِنِي فِي سَمْعِي، اللَّهُمَّ عَافِنِي فِي بَصَرِي.', count: '٣ مرات' },
    { text: 'بِسْمِ اللهِ الَّذِي لا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الأَرْضِ وَلا فِي السَّمَاءِ وَهُوَ السَّمِيعُ العَلِيمُ.', count: '٣ مرات' }
  ],
  evening: [
    { text: 'أَمْسَيْنَا وَأَمْسَى المُلْكُ لِلَّهِ، والحَمْدُ لِلَّهِ، لا إلهَ إلَّا اللهُ وَحْدَهُ لا شَريكَ لَهُ.', count: 'مرة' },
    { text: 'اللَّهُمَّ بِكَ أَمْسَيْنَا، وَبِكَ أَصْبَحْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ المَصِيرُ.', count: 'مرة' },
    { text: 'أَعُوذُ بِكَلِمَاتِ اللهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ.', count: '٣ مرات' },
    { text: 'اللَّهُمَّ إنِّي أَسْأَلُكَ العَافِيَةَ فِي الدُّنْيَا وَالآخِرَةِ.', count: 'مرة' },
    { text: 'سُبْحَانَ اللهِ وَبِحَمْدِهِ، عَدَدَ خَلْقِهِ، وَرِضَا نَفْسِهِ، وَزِنَةَ عَرْشِهِ، وَمِدَادَ كَلِمَاتِهِ.', count: '٣ مرات' }
  ],
  sleep: [
    { text: 'بِاسْمِكَ اللَّهُمَّ أَمُوتُ وَأَحْيَا.', count: 'مرة' },
    { text: 'اللَّهُمَّ قِنِي عَذَابَكَ يَوْمَ تَبْعَثُ عِبَادَكَ.', count: '٣ مرات' },
    { text: 'سُبْحَانَ اللهِ (٣٣) والحَمْدُ لِلَّهِ (٣٣) واللهُ أَكْبَرُ (٣٤).', count: 'قبل النوم' },
    { text: 'قراءة آية الكرسي.', count: 'مرة' },
    { text: 'قراءة سورة الإخلاص والمعوذتين.', count: '٣ مرات' }
  ]
};

export const defaultRamadanProgram: RamadanProgramItem[] = [
  { id: 'ram-1', title: 'السحور والدعاء في الثلث الأخير من الليل', timeLabel: 'قبل الفجر', done: false },
  { id: 'ram-2', title: 'صلاة الفجر وأذكار الصباح', timeLabel: 'الفجر', done: false },
  { id: 'ram-3', title: 'قراءة الورد اليومي (جزء أو ما تيسّر)', timeLabel: 'الضحى / الظهر', done: false },
  { id: 'ram-4', title: 'أذكار المساء والدعاء قبل الإفطار', timeLabel: 'قبل المغرب', done: false },
  { id: 'ram-5', title: 'إفطار على تمر وماء ودعاء الإفطار', timeLabel: 'المغرب', done: false },
  { id: 'ram-6', title: 'صلاة العشاء والتراويح مع العيلة', timeLabel: 'العشاء', done: false },
  { id: 'ram-7', title: 'صدقة اليوم أو صلة رحم أو إطعام', timeLabel: 'خلال اليوم', done: false }
];

export const ramadanDuasData: Array<{ title: string; text: string; occasion: string }> = [
  {
    title: 'دعاء الإفطار',
    occasion: 'عند أذان المغرب',
    text: 'ذَهَبَ الظَّمَأُ، وَابْتَلَّتِ الْعُرُوقُ، وَثَبَتَ الأَجْرُ إِنْ شَاءَ اللَّهُ. اللَّهُمَّ لَكَ صُمْتُ، وَعَلَى رِزْقِكَ أَفْطَرْتُ.'
  },
  {
    title: 'دعاء ليلة القدر والعشر الأواخر',
    occasion: 'العشر الأواخر',
    text: 'اللَّهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ الْعَفْوَ فَاعْفُ عَنِّي.'
  },
  {
    title: 'دعاء رؤية الهلال واستقبال رمضان',
    occasion: 'بداية الشهر',
    text: 'اللَّهُمَّ أَهِلَّهُ عَلَيْنَا بِالْيُمْنِ وَالإِيمَانِ، وَالسَّلَامَةِ وَالإِسْلَامِ، رَبِّي وَرَبُّكَ اللَّهُ.'
  },
  {
    title: 'دعاء جامع للعائلة والأولاد في رمضان',
    occasion: 'قبل الإفطار',
    text: 'رَبَّنَا هَبْ لَنَا مِنْ أَزْوَاجِنَا وَذُرِّيَّاتِنَا قُرَّةَ أَعْيُنٍ وَاجْعَلْنَا لِلْمُتَّقِينَ إِمَامًا، اللَّهُمَّ بارك لنا في أهلنا وبيتنا وتقبّل صيامنا وقيامنا.'
  },
  {
    title: 'دعاء الثلث الأخير من الليل والسحور',
    occasion: 'وقت السحر',
    text: 'اللَّهُمَّ اغْفِرْ لِي ذَنْبِي كُلَّهُ، دِقَّهُ وَجِلَّهُ، وَأَوَّلَهُ وَآخِرَهُ، وَعَلَانِيَتَهُ وَسِرَّهُ، اللَّهُمَّ بَارِكْ لَنَا فِي سَحُورِنَا وَأَعِنَّا عَلَى صِيَامِ النَّهَارِ.'
  },
  {
    title: 'دعاء لمن أفطر عند أهل بيت',
    occasion: 'العزائم والضيافة',
    text: 'أَفْطَرَ عِنْدَكُمُ الصَّائِمُونَ، وَأَكَلَ طَعَامَكُمُ الأَبْرَارُ، وَصَلَّتْ عَلَيْكُمُ المَلَائِكَةُ.'
  },
  {
    title: 'دعاء التوفيق والقبول',
    occasion: 'دبر الصلوات',
    text: 'اللَّهُمَّ أَعِنِّي عَلَى ذِكْرِكَ، وَشُكْرِكَ، وَحُسْنِ عِبَادَتِكَ، وَتَقَبَّلْ مِنَّا إِنَّكَ أَنْتَ السَّمِيعُ الْعَلِيمُ.'
  }
];

export const ramadanTasbeehList: Array<{ id: string; text: string; target: number }> = [
  { id: 't1', text: 'اللَّهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ الْعَفْوَ فَاعْفُ عَنِّي', target: 33 },
  { id: 't2', text: 'سُبْحَانَ اللهِ وَبِحَمْدِهِ، سُبْحَانَ اللهِ الْعَظِيمِ', target: 100 },
  { id: 't3', text: 'أَسْتَغْفِرُ اللهَ الْعَظِيمَ وَأَتُوبُ إِلَيْهِ', target: 100 },
  { id: 't4', text: 'لَا إِلَهَ إِلَّا اللهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ', target: 33 },
  { id: 't5', text: 'اللَّهُمَّ صَلِّ وَسَلِّمْ وَبَارِكْ عَلَى نَبِيِّنَا مُحَمَّدٍ', target: 100 },
  { id: 't6', text: 'سُبْحَانَ اللهِ، وَالْحَمْدُ لِلَّهِ، وَلَا إِلَهَ إِلَّا اللهُ، وَاللهُ أَكْبَرُ', target: 33 }
];

export interface FamilyQuizQuestion {
  id: number;
  question: string;
  options: string[];
  answerIndex: number;
  hint: string;
}

export const familyQuizQuestions: FamilyQuizQuestion[] = [];
