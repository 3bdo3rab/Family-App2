import React, { useState } from 'react';
import { Download, Smartphone, CheckCircle2, Share, X } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'card';
  onInstalled?: () => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'header',
  onInstalled,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  const handleInstallClick = async () => {
    const accepted = await install();
    if (accepted) {
      onInstalled?.();
    }
  };

  // Card variant inside SettingsModal
  if (variant === 'card') {
    if (isInstalled) {
      return (
        <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50/70 p-3.5 shadow-xs flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div>
            <h4 className="text-sm font-black text-emerald-900">التطبيق مثبّت على جهازك</h4>
            <p className="text-[11px] font-bold text-emerald-700">
              دفتر العيلة يعمل الآن كتطبيق مستقل ويدعم العمل السريع حتى مع ضعف الإنترنت.
            </p>
          </div>
        </div>
      );
    }

    return (
      <div className="rounded-2xl border-2 border-emerald-300 bg-gradient-to-br from-emerald-50 via-teal-50/60 to-white p-4 shadow-xs space-y-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-b from-[#25d366] to-[#128c7e] text-white shadow-[0_3px_0_#075e54]">
            <Smartphone className="h-5 w-5" />
          </div>
          <div>
            <h4 className="text-sm font-black text-slate-800">تثبيت التطبيق على الهاتف (PWA)</h4>
            <p className="text-[11px] font-bold text-slate-600 leading-relaxed">
              ثبّت دفتر العيلة على شاشة الأندرويد الرئيسية ليفتح بشاشة كاملة مثل التطبيقات الأصلية.
            </p>
          </div>
        </div>

        {isInstallable ? (
          <button
            onClick={handleInstallClick}
            className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-white/40 bg-gradient-to-b from-[#25d366] to-[#128c7e] py-2.5 text-xs font-black text-white shadow-[0_3px_0_#075e54] transition hover:brightness-105 active:translate-y-0.5 active:shadow-none"
          >
            <Download className="h-4 w-4" />
            <span>تثبيت التطبيق الآن على الجهاز</span>
          </button>
        ) : isIOS ? (
          <div className="rounded-xl border border-emerald-200 bg-white p-3 text-[11px] font-bold text-slate-700 space-y-1">
            <div className="font-black text-emerald-800 flex items-center gap-1.5">
              <Share className="h-3.5 w-3.5" />
              خطوات التثبيت على iPhone / iPad (Safari):
            </div>
            <p>1. اضغط على زر <strong>المشاركة (Share)</strong> أسفل شريط Safari.</p>
            <p>2. اختر <strong>«إضافة إلى الشاشة الرئيسية» (Add to Home Screen)</strong> ثم <strong>إضافة</strong>.</p>
          </div>
        ) : (
          <div className="rounded-xl border border-emerald-200 bg-white p-3 text-[11px] font-bold text-slate-700 space-y-1">
            <div className="font-black text-emerald-800">خطوات التثبيت على Android (Google Chrome):</div>
            <p>1. افتح رابط التطبيق المباشر في متصفح <strong>Chrome</strong> على هاتف الأندرويد.</p>
            <p>2. اضغط على زر التثبيت الذي سيظهر تلقائياً، أو اضغط على <strong>⋮</strong> ثم <strong>«تثبيت التطبيق» (Install app)</strong>.</p>
          </div>
        )}
      </div>
    );
  }

  // Header variant inside TopBar: hide automatically when already installed
  if (isInstalled) {
    return null;
  }

  // Chromium / Android / Desktop native one-tap install
  if (isInstallable) {
    return (
      <button
        onClick={handleInstallClick}
        aria-label="تثبيت التطبيق"
        title="تثبيت دفتر العيلة على جهازك"
        className="flex h-10 items-center gap-1.5 rounded-xl border-2 border-white/40 bg-gradient-to-b from-[#25d366] to-[#128c7e] px-2.5 sm:px-3 text-xs font-black text-white shadow-[0_3px_0_#075e54,inset_0_1px_0_rgba(255,255,255,0.4)] transition hover:brightness-105 active:translate-y-0.5 active:shadow-none"
      >
        <Download className="h-4 w-4 shrink-0" />
        <span className="hidden xs:inline sm:inline">تثبيت</span>
      </button>
    );
  }

  // iOS Safari guided install flow
  if (isIOS) {
    return (
      <>
        <button
          onClick={() => setShowIOSGuide(true)}
          aria-label="تثبيت على iPhone"
          title="تثبيت دفتر العيلة على الشاشة الرئيسية"
          className="flex h-10 items-center gap-1.5 rounded-xl border-2 border-white/40 bg-gradient-to-b from-[#25d366] to-[#128c7e] px-2.5 sm:px-3 text-xs font-black text-white shadow-[0_3px_0_#075e54,inset_0_1px_0_rgba(255,255,255,0.4)] transition hover:brightness-105 active:translate-y-0.5 active:shadow-none"
        >
          <Download className="h-4 w-4 shrink-0" />
          <span className="hidden sm:inline">تثبيت</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs">
            <div className="w-full max-w-sm rounded-[28px] border-4 border-white bg-[#fffaf0] p-5 text-right text-slate-800 shadow-2xl">
              <div className="flex items-center justify-between border-b border-amber-200 pb-3">
                <h3 className="text-base font-black text-[#1553b8] flex items-center gap-2">
                  <Smartphone className="h-5 w-5 text-emerald-600" />
                  تثبيت دفتر العيلة على iPhone
                </h3>
                <button
                  onClick={() => setShowIOSGuide(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-100 text-slate-700 hover:bg-amber-200"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-3 space-y-2 text-xs font-bold leading-relaxed text-slate-700">
                <p>1. اضغط على زر <strong>المشاركة (Share)</strong> في شريط متصفح Safari.</p>
                <p>2. مرّر للأسفل واختر <strong>«إضافة إلى الشاشة الرئيسية» (Add to Home Screen)</strong>.</p>
                <p>3. اضغط <strong>إضافة</strong> ليظهر دفتر العيلة كأيقونة تطبيق على شاشة هاتفك.</p>
              </div>
              <button
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full rounded-xl bg-[#1f6fe0] py-2.5 text-xs font-black text-white shadow-[0_3px_0_#1553b8] active:translate-y-0.5 active:shadow-none"
              >
                حسناً، فهمت
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
