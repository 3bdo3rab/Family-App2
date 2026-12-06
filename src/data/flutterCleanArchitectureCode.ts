export interface FlutterCodeFile {
  path: string;
  layer: 'Core' | 'Domain' | 'Data' | 'Presentation' | 'Config';
  title: string;
  description: string;
  code: string;
}

export const flutterCleanArchitectureFiles: FlutterCodeFile[] = [
  {
    path: 'pubspec.yaml',
    layer: 'Config',
    title: 'ملف الإعدادات والمكتبات (pubspec.yaml)',
    description: 'حزم Flutter الأساسية + التسجيل الصوتي + البصمة البيومترية + ودجت شاشة الأندرويد + توليد PDF.',
    code: `name: family_notebook
description: "دفتر العيلة - تطبيق أندرويد العائلي الذكي ببنية Clean Architecture"
publish_to: 'none'
version: 2.0.0+1

environment:
  sdk: '>=3.3.0 <4.0.0'

dependencies:
  flutter:
    sdk: flutter
  flutter_localizations:
    sdk: flutter

  # State Management & Dependency Injection
  flutter_bloc: ^8.1.5
  get_it: ^7.7.0
  equatable: ^2.0.5
  dartz: ^0.10.2

  # Local Persistence & Backup
  hive: ^2.2.3
  hive_flutter: ^1.1.0
  shared_preferences: ^2.2.3
  path_provider: ^2.1.3

  # Audio Memories & Printable PDF Album (Stage 1)
  record: ^5.1.0
  audioplayers: ^6.0.0
  pdf: ^3.10.8
  printing: ^5.12.0

  # Pediatric Growth Charts (Stage 2 & 3)
  fl_chart: ^0.68.0

  # Android Native Tech: Biometrics & Home Screen Widget (Stage 4)
  local_auth: ^2.2.0
  home_widget: ^0.6.0
  flutter_local_notifications: ^17.1.1

  # Network & APIs (Weather, Prayer Times)
  http: ^1.2.1
  geolocator: ^11.0.0
  intl: ^0.19.0
  google_fonts: ^6.2.1

dev_dependencies:
  flutter_test:
    sdk: flutter
  flutter_lints: ^3.0.2
  build_runner: ^2.4.9
  hive_generator: ^2.0.1`
  },
  {
    path: 'lib/core/theme/family_theme.dart',
    layer: 'Core',
    title: 'نظام التصميم والألوان (Core Theme)',
    description: 'الألوان الدافئة والتصميم المرح (Baloo Bhaijaan 2 & Cairo)، مع دعم الأزرار البارزة ثلاثية الأبعاد.',
    code: `import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

class FamilyColors {
  static const Color ink = Color(0xFF243044);
  static const Color muted = Color(0xFF7B8496);
  static const Color paper = Color(0xFFFBF6EA);
  static const Color cream = Color(0xFFF3EAD6);
  static const Color line = Color(0xFFE9DEC4);
  static const Color card = Color(0xFFFFFAF0);

  static const Color blue = Color(0xFF1F6FE0);
  static const Color blueDark = Color(0xFF1553B8);
  static const Color red = Color(0xFFE5473B);
  static const Color redDark = Color(0xFFB82F26);
  static const Color green = Color(0xFF2FA84F);
  static const Color greenDark = Color(0xFF1F7C38);
  static const Color yellow = Color(0xFFF7B928);
  static const Color purple = Color(0xFF7A4FD6);
  static const Color orange = Color(0xFFF2892A);
  static const Color teal = Color(0xFF14A3A3);
}

class FamilyTheme {
  static ThemeData get lightTheme {
    return ThemeData(
      useMaterial3: true,
      scaffoldBackgroundColor: FamilyColors.cream,
      primaryColor: FamilyColors.blue,
      colorScheme: ColorScheme.fromSeed(
        seedColor: FamilyColors.blue,
        surface: FamilyColors.card,
      ),
      fontFamily: GoogleFonts.cairo().fontFamily,
      textTheme: TextTheme(
        displayLarge: GoogleFonts.balooBhaijaan2(
          color: FamilyColors.blueDark,
          fontWeight: FontWeight.w800,
        ),
        titleLarge: GoogleFonts.balooBhaijaan2(
          color: FamilyColors.blueDark,
          fontWeight: FontWeight.w700,
          fontSize: 20,
        ),
        bodyLarge: GoogleFonts.almarai(
          color: FamilyColors.ink,
          fontSize: 15,
        ),
      ),
    );
  }
}`
  },
  {
    path: 'lib/features/memories/presentation/widgets/voice_memory_recorder.dart',
    layer: 'Presentation',
    title: 'مسجل ومشغل الذكريات الصوتية (Stage 1: Voice Recorder)',
    description: 'تسجيل صوت الطفل (أول كلمة أو ضحكة) وحفظ المسار الصوتي مع الذكرى وإمكانية التشغيل المباشر.',
    code: `import 'package:flutter/material.dart';
import 'package:record/record.dart';
import 'package:audioplayers/audioplayers.dart';
import 'package:path_provider/path_provider.dart';

class VoiceMemoryRecorder extends StatefulWidget {
  final ValueChanged<String?> onAudioRecorded;
  const VoiceMemoryRecorder({super.key, required this.onAudioRecorded});

  @override
  State<VoiceMemoryRecorder> createState() => _VoiceMemoryRecorderState();
}

class _VoiceMemoryRecorderState extends State<VoiceMemoryRecorder> {
  final AudioRecorder _recorder = AudioRecorder();
  final AudioPlayer _player = AudioPlayer();
  bool _isRecording = false;
  String? _recordedFilePath;

  Future<void> _toggleRecording() async {
    if (_isRecording) {
      final path = await _recorder.stop();
      setState(() {
        _isRecording = false;
        _recordedFilePath = path;
      });
      widget.onAudioRecorded(path);
    } else {
      if (await _recorder.hasPermission()) {
        final dir = await getApplicationDocumentsDirectory();
        final filePath = '\${dir.path}/memory_voice_\${DateTime.now().millisecondsSinceEpoch}.m4a';
        await _recorder.start(const RecordConfig(), path: filePath);
        setState(() => _isRecording = true);
      }
    }
  }

  Future<void> _playRecorded() async {
    if (_recordedFilePath != null) {
      await _player.play(DeviceFileSource(_recordedFilePath!));
    }
  }

  @override
  void dispose() {
    _recorder.dispose();
    _player.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        ElevatedButton.icon(
          onPressed: _toggleRecording,
          icon: Icon(_isRecording ? Icons.stop_circle : Icons.mic),
          label: Text(_isRecording ? 'إيقاف التسجيل' : 'تسجيل صوت الطفل 🎙️'),
        ),
        if (_recordedFilePath != null) ...[
          const SizedBox(width: 8),
          IconButton(
            onPressed: _playRecorded,
            icon: const Icon(Icons.volume_up_rounded),
            tooltip: 'استماع للتسجيل',
          ),
        ],
      ],
    );
  }
}`
  },
  {
    path: 'lib/features/health/presentation/screens/child_growth_screen.dart',
    layer: 'Presentation',
    title: 'مخطط نمو الطفل واللقاحات (Stage 2: Growth & Vaccines)',
    description: 'رسم منحنى الوزن والطول باستخدام fl_chart ومتابعة جدول اللقاحات الأساسي للطفل.',
    code: `import 'package:flutter/material.dart';
import 'package:fl_chart/fl_chart.dart';
import '../../../../core/theme/family_theme.dart';

class GrowthPoint {
  final int ageMonths;
  final double weightKg;
  final double heightCm;
  const GrowthPoint(this.ageMonths, this.weightKg, this.heightCm);
}

class ChildGrowthChartWidget extends StatelessWidget {
  final List<GrowthPoint> records;
  const ChildGrowthChartWidget({super.key, required this.records});

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: 220,
      child: LineChart(
        LineChartData(
          gridData: const FlGridData(show: true),
          borderData: FlBorderData(show: false),
          lineBarsData: [
            // منحنى الوزن بالكيلوغرام
            LineChartBarData(
              spots: records.map((r) => FlSpot(r.ageMonths.toDouble(), r.weightKg)).toList(),
              isCurved: true,
              color: FamilyColors.blue,
              barWidth: 4,
              dotData: const FlDotData(show: true),
            ),
            // منحنى الطول مقسوماً للتناسب البصري
            LineChartBarData(
              spots: records.map((r) => FlSpot(r.ageMonths.toDouble(), r.heightCm / 5)).toList(),
              isCurved: true,
              color: FamilyColors.green,
              barWidth: 3,
              dotData: const FlDotData(show: true),
            ),
          ],
        ),
      ),
    );
  }
}`
  },
  {
    path: 'lib/core/security/biometric_auth_service.dart',
    layer: 'Core',
    title: 'خدمة الحماية بالبصمة ورمز PIN (Stage 4: Biometric Auth)',
    description: 'حماية قسم المحفوظات والوثائق العائلية باستخدام بصمة الإصبع أو التعرف على الوجه عبر local_auth.',
    code: `import 'package:local_auth/local_auth.dart';
import 'package:shared_preferences/shared_preferences.dart';

class BiometricAuthService {
  final LocalAuthentication _auth = LocalAuthentication();
  static const String _pinKey = 'family_vault_pin';

  Future<bool> authenticateWithBiometrics() async {
    try {
      final canCheck = await _auth.canCheckBiometrics;
      final isSupported = await _auth.isDeviceSupported();
      if (!canCheck || !isSupported) return false;

      return await _auth.authenticate(
        localizedReason: 'الرجاء تأكيد بصمة الإصبع لفتح محفوظات العيلة',
        options: const AuthenticationOptions(
          biometricOnly: false,
          stickyAuth: true,
        ),
      );
    } catch (_) {
      return false;
    }
  }

  Future<bool> verifyPin(String enteredPin) async {
    final prefs = await SharedPreferences.getInstance();
    final savedPin = prefs.getString(_pinKey) ?? '1234';
    return enteredPin == savedPin;
  }
}`
  },
  {
    path: 'lib/features/widget/android_home_widget_service.dart',
    layer: 'Data',
    title: 'خدمة ودجت شاشة الأندرويد (Stage 4: Android Home Widget)',
    description: 'مزامنة الصلاة القادمة، موعد الدواء، وأهم ٣ نواقص في قائمة التسوق مع ودجت الشاشة الرئيسية للأندرويد.',
    code: `import 'package:home_widget/home_widget.dart';

class AndroidHomeWidgetService {
  static const String androidWidgetName = 'FamilyNotebookWidgetProvider';

  static Future<void> updateFamilyWidget({
    required String nextPrayerName,
    required String nextPrayerTime,
    required String nextHealthReminder,
    required List<String> topShoppingItems,
  }) async {
    await HomeWidget.saveWidgetData<String>('next_prayer_name', nextPrayerName);
    await HomeWidget.saveWidgetData<String>('next_prayer_time', nextPrayerTime);
    await HomeWidget.saveWidgetData<String>('next_health_event', nextHealthReminder);
    await HomeWidget.saveWidgetData<String>('shopping_preview', topShoppingItems.take(3).join(' · '));

    await HomeWidget.updateWidget(
      name: androidWidgetName,
      androidName: androidWidgetName,
    );
  }
}`
  },
  {
    path: 'lib/features/memories/domain/entities/memory.dart',
    layer: 'Domain',
    title: 'كيان الذكرى مع دعم الصوت (Domain: Memory Entity)',
    description: 'الكيان الأساسي لحفظ أحداث الطفولة والذكريات الصوتية والمرئية.',
    code: `import 'package:equatable/equatable.dart';

enum MemoryCategory { firstStep, firstWord, firstTooth, birthday, school, photo, other }

class Memory extends Equatable {
  final String id;
  final String title;
  final String childName;
  final String details;
  final DateTime date;
  final MemoryCategory category;
  final String? photoPath;
  final String? audioPath;
  final String? audioDuration;
  final String iconEmoji;

  const Memory({
    required this.id,
    required this.title,
    required this.childName,
    required this.details,
    required this.date,
    required this.category,
    this.photoPath,
    this.audioPath,
    this.audioDuration,
    required this.iconEmoji,
  });

  @override
  List<Object?> get props => [
        id,
        title,
        childName,
        details,
        date,
        category,
        photoPath,
        audioPath,
        audioDuration
      ];
}`
  },
  {
    path: 'lib/main.dart',
    layer: 'Core',
    title: 'نقطة الانطلاق الرئيسية (lib/main.dart)',
    description: 'تهيئة Hive، حقن التبعيات (GetIt)، ودعم اللغة العربية RTL.',
    code: `import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:hive_flutter/hive_flutter.dart';
import 'core/theme/family_theme.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await Hive.initFlutter();
  runApp(const FamilyNotebookApp());
}

class FamilyNotebookApp extends StatelessWidget {
  const FamilyNotebookApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'دفتر العيلة',
      debugShowCheckedModeBanner: false,
      theme: FamilyTheme.lightTheme,
      locale: const Locale('ar', 'SY'),
      supportedLocales: const [
        Locale('ar', 'SY'),
        Locale('ar', 'SA'),
      ],
      localizationsDelegates: const [
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],
      home: const Scaffold(
        body: Center(child: Text('دفتر العيلة - النسخة المتكاملة')),
      ),
    );
  }
}`
  }
];
