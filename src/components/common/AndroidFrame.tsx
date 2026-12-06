import React, { useState, useEffect } from 'react';
import { Wifi, BatteryMedium, Signal, Smartphone, Monitor } from 'lucide-react';

interface AndroidFrameProps {
  children: React.ReactNode;
  active: boolean;
  onToggleActive: () => void;
}

export const AndroidFrame: React.FC<AndroidFrameProps> = ({
  children,
  active,
  onToggleActive
}) => {
  const [currentTime, setCurrentTime] = useState('');

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setCurrentTime(
        now.toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: false
        })
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  if (!active) {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen bg-[#e8dfc8] py-4 px-2 sm:px-6 flex flex-col items-center justify-center">
      {/* Top Controller Bar */}
      <div className="mb-3 flex items-center justify-between gap-4 w-full max-w-[430px] rounded-2xl bg-[#243044] px-4 py-2 text-white shadow-md">
        <div className="flex items-center gap-2">
          <Smartphone className="h-4 w-4 text-emerald-400" />
          <span className="text-xs font-bold font-display">محاكي Android (Pixel 9 Pro / Flutter)</span>
        </div>
        <button
          onClick={onToggleActive}
          className="flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-1 text-xs font-bold text-amber-200 hover:bg-white/25 transition active:scale-95"
        >
          <Monitor className="h-3.5 w-3.5" />
          <span>ملء الشاشة</span>
        </button>
      </div>

      {/* Android Device Shell */}
      <div className="relative w-full max-w-[430px] h-[870px] rounded-[48px] bg-[#1a2130] p-3 shadow-[0_25px_60px_rgba(0,0,0,0.35),0_0_0_10px_#2d3748,0_0_0_12px_#1a202c]">
        {/* Device Buttons on edges */}
        <div className="absolute -left-3 top-28 h-12 w-1.5 rounded-l-md bg-slate-700" />
        <div className="absolute -left-3 top-44 h-12 w-1.5 rounded-l-md bg-slate-700" />
        <div className="absolute -right-3 top-32 h-16 w-1.5 rounded-r-md bg-slate-700" />

        {/* Screen Bezel */}
        <div className="relative flex h-full w-full flex-col overflow-hidden rounded-[38px] bg-[#f3ead6] shadow-inner">
          {/* Android Status Bar */}
          <div className="relative z-30 flex h-8 w-full items-center justify-between px-6 pt-1 text-[11px] font-bold text-slate-800 bg-transparent select-none">
            {/* Clock */}
            <span className="font-sans font-semibold tracking-tight">{currentTime || '14:20'}</span>

            {/* Front Camera Punch-hole */}
            <div className="absolute left-1/2 -translate-x-1/2 top-1.5 h-4 w-4 rounded-full bg-black/90 ring-2 ring-slate-800 flex items-center justify-center">
              <div className="h-1.5 w-1.5 rounded-full bg-blue-950/60" />
            </div>

            {/* System Icons */}
            <div className="flex items-center gap-1.5 text-slate-700">
              <Signal className="h-3 w-3" />
              <Wifi className="h-3 w-3" />
              <div className="flex items-center gap-0.5">
                <span className="text-[10px]">98%</span>
                <BatteryMedium className="h-3.5 w-3.5" />
              </div>
            </div>
          </div>

          {/* App Screen Content with internal scroll */}
          <div className="relative flex-1 overflow-y-auto overflow-x-hidden p-2 sm:p-3 pb-24">
            {children}
          </div>

          {/* Android Gesture Navigation Bar */}
          <div className="absolute bottom-1 left-1/2 -translate-x-1/2 z-30 flex h-4 w-32 items-center justify-center">
            <div className="h-1 w-28 rounded-full bg-slate-600/70" />
          </div>
        </div>
      </div>
    </div>
  );
};
