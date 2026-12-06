import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'حدث خطأ غير متوقع في التطبيق'
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('App ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="min-h-screen flex items-center justify-center bg-[#f6f1e4] p-4 text-right"
        >
          <div className="w-full max-w-md rounded-[28px] border-4 border-white bg-[#fffdf8] p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-100 text-2xl">
                ⚠️
              </div>
              <div>
                <h2 className="font-display text-lg font-black text-slate-800">
                  حدث خلل بسيط
                </h2>
                <p className="text-xs font-bold text-slate-500">
                  لا تقلق، بياناتك محفوظة بأمان. اضغط تحديث للعودة للتطبيق.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="toy-btn toy-btn-blue w-full justify-center py-2.5 text-sm"
            >
              إعادة تحميل دفتر العيلة
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
