import React, { useState } from 'react';
import { getLocalISODate } from '../../utils/formatPrefs';
import { flutterCleanArchitectureFiles, FlutterCodeFile } from '../../data/flutterCleanArchitectureCode';
import { HealthEvent, ShoppingItem } from '../../types';
import { Storage } from '../../data/storage';
import {
  Code2,
  Layers,
  Copy,
  Check,
  Download,
  Upload,
  FolderTree,
  Cpu,
  Smartphone,
  Sparkles,
  DatabaseBackup,
  LayoutTemplate,
  Moon,
  Sun
} from 'lucide-react';

interface CleanArchitecturePageProps {
  events: HealthEvent[];
  shopping: ShoppingItem[];
  onRestoreBackupSuccess: () => void;
  onShowToast: (msg: string) => void;
}

export const CleanArchitecturePage: React.FC<CleanArchitecturePageProps> = ({
  events,
  shopping,
  onRestoreBackupSuccess,
  onShowToast
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'code' | 'widget' | 'backup'>('code');
  const [selectedFile, setSelectedFile] = useState<FlutterCodeFile>(flutterCleanArchitectureFiles[0]);
  const [copied, setCopied] = useState(false);
  const [widgetDarkTheme, setWidgetDarkTheme] = useState(false);

  const handleCopyCode = () => {
    navigator.clipboard.writeText(selectedFile.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadFile = () => {
    const blob = new Blob([selectedFile.code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = selectedFile.path.split('/').pop() || 'code.dart';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportBackup = () => {
    const json = Storage.exportAllBackupData();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const dateStr = getLocalISODate();
    a.download = `family_notebook_backup_${dateStr}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onShowToast('✅ تم تحميل ملف النسخة الاحتياطية الكاملة بنجاح');
  };

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = reader.result as string;
      const ok = Storage.importAllBackupData(content);
      if (ok) {
        onRestoreBackupSuccess();
        onShowToast('🎉 تمت استعادة جميع بيانات العائلة بنجاح!');
      } else {
        onShowToast('⚠️ ملف النسخة الاحتياطية غير صالح');
      }
    };
    reader.readAsText(file);
  };

  const layerColors: Record<string, string> = {
    Core: 'text-purple-800',
    Domain: 'text-blue-800',
    Data: 'text-amber-800',
    Presentation: 'text-emerald-800',
    Config: 'text-rose-800'
  };

  const nextHealthEvent = events[0];
  const pendingShopping = shopping.filter((s) => !s.done).slice(0, 3);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-black text-[#1553b8] flex items-center gap-2">
            <Code2 className="h-6 w-6 text-amber-500" />
            تقنيات الأندرويد، النسخ الاحتياطي، وكود Flutter
          </h2>
          <p className="text-xs font-bold text-[#7b8496]">
            معمارية Clean Architecture، ودجت شاشة الأندرويد الخارجية، ونظام النسخ الاحتياطي الشامل
          </p>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-2 rounded-2xl border-2 border-white bg-[#fffaf0] p-2 shadow-sm">
        <button
          onClick={() => setActiveSubTab('code')}
          className={`flex-1 min-w-[140px] flex items-center justify-center gap-2 rounded-xl py-2.5 px-4 text-xs font-black transition whitespace-nowrap ${
            activeSubTab === 'code'
              ? 'bg-[#1f6fe0] text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-blue-50'
          }`}
        >
          <Code2 className="h-4 w-4" />
          <span>كود Flutter Clean Architecture</span>
        </button>

        <button
          onClick={() => setActiveSubTab('widget')}
          className={`flex-1 min-w-[140px] flex items-center justify-center gap-2 rounded-xl py-2.5 px-4 text-xs font-black transition whitespace-nowrap ${
            activeSubTab === 'widget'
              ? 'bg-[#14a3a3] text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-teal-50'
          }`}
        >
          <LayoutTemplate className="h-4 w-4" />
          <span>ودجت شاشة الأندرويد 📱</span>
        </button>

        <button
          onClick={() => setActiveSubTab('backup')}
          className={`flex-1 min-w-[140px] flex items-center justify-center gap-2 rounded-xl py-2.5 px-4 text-xs font-black transition whitespace-nowrap ${
            activeSubTab === 'backup'
              ? 'bg-[#2fa84f] text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-emerald-50'
          }`}
        >
          <DatabaseBackup className="h-4 w-4" />
          <span>النسخ الاحتياطي والاستعادة ☁️</span>
        </button>
      </div>

      {/* SUB-TAB 1: FLUTTER CLEAN ARCHITECTURE CODE EXPLORER */}
      {activeSubTab === 'code' && (
        <div className="space-y-6">
          {/* Visual Architectural Layers Diagram */}
          <div className="rounded-[26px] border-4 border-white bg-gradient-to-br from-slate-900 to-slate-800 p-6 text-white shadow-xl">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-700">
              <div className="flex items-center gap-2">
                <Layers className="h-5 w-5 text-amber-400" />
                <h3 className="font-display text-base font-bold text-amber-300">
                  مخطط طبقات Clean Architecture المحدث (المراحل ١ - ٤)
                </h3>
              </div>
              <span className="text-xs text-slate-300 font-mono">
                BLoC + Hive + LocalAuth + HomeWidget
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-right">
              <div className="rounded-2xl border border-emerald-500/40 bg-emerald-950/40 p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-black text-emerald-400">1. Presentation</span>
                  <Smartphone className="h-4 w-4 text-emerald-400" />
                </div>
                <p className="text-xs text-slate-300 leading-relaxed font-bold">
                  • BLoC State Management
                  <br />
                  • VoiceRecorder & GrowthChart
                  <br />
                  • Biometric PIN Gate Screen
                  <br />
                  • Printable PDF Booklet
                </p>
              </div>

              <div className="rounded-2xl border border-blue-500/40 bg-blue-950/40 p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-black text-blue-400">2. Domain (Pure Core)</span>
                  <Cpu className="h-4 w-4 text-blue-400" />
                </div>
                <p className="text-xs text-slate-300 leading-relaxed font-bold">
                  • Entities (Memory, Growth, Vaccine)
                  <br />
                  • UseCases (SyncRecipeToCart)
                  <br />
                  • Repository Contracts
                </p>
              </div>

              <div className="rounded-2xl border border-amber-500/40 bg-amber-950/40 p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-black text-amber-400">3. Data Layer</span>
                  <FolderTree className="h-4 w-4 text-amber-400" />
                </div>
                <p className="text-xs text-slate-300 leading-relaxed font-bold">
                  • Hive Local Boxes
                  <br />
                  • JSON Full Backup Serializer
                  <br />
                  • Android HomeWidget Sync
                </p>
              </div>

              <div className="rounded-2xl border border-purple-500/40 bg-purple-950/40 p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-black text-purple-400">4. Native Android</span>
                  <Sparkles className="h-4 w-4 text-purple-400" />
                </div>
                <p className="text-xs text-slate-300 leading-relaxed font-bold">
                  • local_auth Biometrics
                  <br />
                  • Audio Record & Playback
                  <br />
                  • AppWidgetProvider XML
                </p>
              </div>
            </div>
          </div>

          {/* Code Browser Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left / Sidebar Files Tree */}
            <div className="lg:col-span-4 rounded-[26px] border-4 border-white bg-[#fffaf0] p-4 shadow-[0_0_0_1px_#e9dec4,0_8px_18px_rgba(120,95,40,0.1)]">
              <div className="flex items-center gap-2 mb-3 pb-2 border-b border-amber-200">
                <FolderTree className="h-4 w-4 text-[#1f6fe0]" />
                <h4 className="font-display text-sm font-black text-[#1553b8]">
                  ملفات كود مشروع Flutter
                </h4>
              </div>

              <div className="space-y-1.5 max-h-[500px] overflow-y-auto pr-1">
                {flutterCleanArchitectureFiles.map((f) => {
                  const isSelected = f.path === selectedFile.path;
                  return (
                    <button
                      key={f.path}
                      onClick={() => setSelectedFile(f)}
                      className={`w-full text-right p-2.5 rounded-xl transition flex flex-col gap-1 ${
                        isSelected
                          ? 'bg-blue-100/90 border-2 border-blue-400 shadow-sm'
                          : 'hover:bg-amber-100/60 border border-transparent'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs font-bold text-slate-800 text-left ltr" dir="ltr">
                          {f.path.split('/').pop()}
                        </span>
                        <span className={`text-[10px] font-black ${layerColors[f.layer] || 'text-slate-600'}`}>
                          {f.layer}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-500 font-bold truncate">
                        {f.title}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right Code Viewer */}
            <div className="lg:col-span-8 rounded-[26px] border-4 border-white bg-[#fffaf0] p-4 shadow-[0_0_0_1px_#e9dec4,0_8px_18px_rgba(120,95,40,0.1)] flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-3 pb-3 border-b border-amber-200">
                <div>
                  <span className="font-mono text-sm font-black text-slate-800" dir="ltr">
                    {selectedFile.path}
                  </span>
                  <p className="text-xs text-slate-500 font-bold mt-1">{selectedFile.description}</p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={handleCopyCode}
                    className="toy-btn toy-btn-blue text-xs py-1.5 px-3"
                  >
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copied ? 'تم النسخ!' : 'نسخ الكود'}</span>
                  </button>
                  <button
                    onClick={handleDownloadFile}
                    className="toy-btn toy-btn-green text-xs py-1.5 px-3"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>تحميل</span>
                  </button>
                </div>
              </div>

              <div className="relative flex-1 rounded-2xl bg-[#1e2433] p-4 shadow-inner overflow-x-auto text-left ltr" dir="ltr">
                <pre className="font-mono text-xs leading-relaxed text-slate-200">
                  <code>{selectedFile.code}</code>
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 2: ANDROID HOME SCREEN WIDGET PREVIEW */}
      {activeSubTab === 'widget' && (
        <div className="rounded-[26px] border-4 border-white bg-[#fffaf0] p-6 shadow-[0_0_0_1px_#e9dec4,0_8px_18px_rgba(120,95,40,0.1)] space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-black text-[#1553b8]">
                معاينة حية لـ ودجت الشاشة الرئيسية للأندرويد (Android Home Widget)
              </h3>
              <p className="text-xs font-bold text-slate-500">
                هكذا يظهر ودجت «دفتر العيلة» على شاشة هاتفك الخارجية دون الحاجة لفتح التطبيق
              </p>
            </div>

            <button
              onClick={() => setWidgetDarkTheme(!widgetDarkTheme)}
              className="toy-btn toy-btn-secondary text-xs py-2 px-3.5"
            >
              {widgetDarkTheme ? <Sun className="h-4 w-4 text-amber-500" /> : <Moon className="h-4 w-4 text-slate-700" />}
              <span>{widgetDarkTheme ? 'الوضع النهاري للودجت' : 'الوضع الليلي للودجت'}</span>
            </button>
          </div>

          {/* Simulated Android Wallpaper Canvas */}
          <div className="mx-auto max-w-lg rounded-[32px] bg-gradient-to-br from-sky-800 via-indigo-900 to-slate-900 p-6 sm:p-8 shadow-2xl border-4 border-slate-700">
            {/* Android Clock on Wallpaper */}
            <div className="text-center text-white/90 mb-6 select-none">
              <div className="font-sans text-4xl font-light tracking-tight tabular-nums">04:45</div>
              <div className="text-xs opacity-75 mt-1">الجمعة، ٢٣ تشرين الأول</div>
            </div>

            {/* THE FAMILY NOTEBOOK ANDROID HOME WIDGET (4x2 size) */}
            <div
              className={`rounded-[26px] p-4 shadow-xl transition border-2 ${
                widgetDarkTheme
                  ? 'bg-slate-900/95 border-slate-700 text-white'
                  : 'bg-[#fffaf0]/95 border-white text-slate-800'
              }`}
            >
              {/* Widget Top Header */}
              <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-amber-200/40">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#e5473b] text-xs font-black text-white">
                    ♡
                  </span>
                  <b className="font-display text-sm font-black text-[#1f6fe0]">دفتر العيلة</b>
                </div>
                <span className="text-[11px] font-bold text-emerald-600">
                  🕌 المغرب 18:50
                </span>
              </div>

              {/* Widget 2-Column Body */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-right">
                {/* Next Health / Medicine */}
                <div
                  className={`rounded-2xl p-3 ${
                    widgetDarkTheme ? 'bg-slate-800' : 'bg-white border border-amber-100'
                  }`}
                >
                  <div className="text-[10px] font-black text-purple-500 mb-1">
                    🩺 الموعد / الدواء القادم
                  </div>
                  <b className="block text-xs font-black truncate">
                    {nextHealthEvent ? nextHealthEvent.title : 'لا توجد مواعيد اليوم'}
                  </b>
                  <span className="text-[11px] opacity-70 tabular-nums">
                    {nextHealthEvent ? `${nextHealthEvent.child} · ${nextHealthEvent.time || 'اليوم'}` : 'كل الأمور تمام'}
                  </span>
                </div>

                {/* Top Shopping Items */}
                <div
                  className={`rounded-2xl p-3 ${
                    widgetDarkTheme ? 'bg-slate-800' : 'bg-white border border-amber-100'
                  }`}
                >
                  <div className="text-[10px] font-black text-emerald-600 mb-1">
                    🛒 قائمة التسوق ({pendingShopping.length})
                  </div>
                  {pendingShopping.length === 0 ? (
                    <span className="text-xs font-bold opacity-70">قائمة التسوق فارغة ✓</span>
                  ) : (
                    <p className="text-xs font-bold truncate">
                      {pendingShopping.map((i) => i.name).join(' · ')}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Simulated Android App Icons Row below Widget */}
            <div className="mt-6 flex justify-around text-center text-white/80 text-[10px] font-bold select-none">
              <div className="flex flex-col items-center gap-1">
                <div className="h-11 w-11 rounded-2xl bg-gradient-to-b from-[#ff6b5e] to-[#e5473b] flex items-center justify-center text-lg shadow-md">
                  ♡
                </div>
                <span>دفتر العيلة</span>
              </div>
              <div className="flex flex-col items-center gap-1">
                <div className="h-11 w-11 rounded-2xl bg-emerald-600 flex items-center justify-center text-lg shadow-md">
                  🕌
                </div>
                <span>صلاتي</span>
              </div>
              <div className="flex flex-col items-center gap-1">
                <div className="h-11 w-11 rounded-2xl bg-blue-600 flex items-center justify-center text-lg shadow-md">
                  📸
                </div>
                <span>الألبوم</span>
              </div>
              <div className="flex flex-col items-center gap-1">
                <div className="h-11 w-11 rounded-2xl bg-amber-500 flex items-center justify-center text-lg shadow-md">
                  🛒
                </div>
                <span>التسوق</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 3: BACKUP & RESTORE */}
      {activeSubTab === 'backup' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Export Card */}
          <div className="rounded-[26px] border-4 border-white bg-[#fffaf0] p-6 shadow-[0_0_0_1px_#e9dec4,0_8px_18px_rgba(120,95,40,0.1)] flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-100 text-[#1f6fe0]">
                <Download className="h-6 w-6" />
              </div>
              <h3 className="font-display text-lg font-black text-[#1553b8]">
                حفظ وتصدير نسخة احتياطية كاملة
              </h3>
              <p className="text-xs font-bold text-slate-600 leading-relaxed">
                قومي بتنزيل ملف واحد يحتوي على كافة ذكريات العيلة، التسجيلات الصوتية، قياسات نمو الأطفال، اللقاحات، المصروف، والطبخات للاحتفاظ بها بأمان على Google Drive أو الهاتف.
              </p>
            </div>

            <button
              onClick={handleExportBackup}
              className="toy-btn toy-btn-blue w-full py-3 text-xs sm:text-sm"
            >
              <Download className="h-4 w-4" /> تحميل ملف النسخة الاحتياطية (.JSON)
            </button>
          </div>

          {/* Import / Restore Card */}
          <div className="rounded-[26px] border-4 border-white bg-[#fffaf0] p-6 shadow-[0_0_0_1px_#e9dec4,0_8px_18px_rgba(120,95,40,0.1)] flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                <Upload className="h-6 w-6" />
              </div>
              <h3 className="font-display text-lg font-black text-[#1553b8]">
                استعادة بيانات العيلة من ملف
              </h3>
              <p className="text-xs font-bold text-slate-600 leading-relaxed">
                عند انتقالك لهاتف جديد أو رغبتك باسترجاع نسخة سابقة، اختاري ملف النسخة الاحتياطية وسيتولى التطبيق استعادة كافة الأقسام والصور فوراً.
              </p>
            </div>

            <label className="toy-btn toy-btn-green w-full py-3 text-xs sm:text-sm cursor-pointer text-center">
              <Upload className="h-4 w-4" /> اختيار ملف واستعادة البيانات فوراً
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleImportBackup}
                className="hidden"
              />
            </label>
          </div>
        </div>
      )}
    </div>
  );
};
