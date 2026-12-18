import React from 'react';
import { AlertTriangle, ChevronDown, Home, RotateCcw } from 'lucide-react';
import { captureAppError } from '../engines/structuredLogger';
import { LanguageCode } from '../types/calculator';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallbackTitle?: string;
  resetKey?: string;
  language?: LanguageCode;
  onGoHome?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

function readStoredLanguage(): LanguageCode {
  try {
    const raw = localStorage.getItem('allcalc_settings_v1');
    if (!raw) return 'en';
    const parsed = JSON.parse(raw) as { language?: string };
    return parsed?.language === 'hi' ? 'hi' : 'en';
  } catch {
    return 'en';
  }
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected display issue',
    };
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, errorMessage: '' });
    }
  }

  componentDidCatch(error: Error) {
    captureAppError('ErrorBoundary', error, {
      screen: this.props.resetKey || 'unknown',
    });
    if (typeof console !== 'undefined') {
      console.error('[ErrorBoundary]', error);
    }
  }

  handleRetry = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const lang = this.props.language ?? readStoredLanguage();
    const isHi = lang === 'hi';

    const title =
      this.props.fallbackTitle ||
      (isHi
        ? 'इस स्क्रीन को लोड करने में समस्या आई'
        : 'Unable to load this screen');

    return (
      <div className="min-h-[280px] flex items-center justify-center p-4">
        <div className="neu-surface rounded-3xl p-6 sm:p-7 max-w-md w-full text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-7 h-7" />
          </div>

          <div className="space-y-1.5">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {title}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {isHi ? (
                <>
                  आपका सहेजा गया डेटा और अन्य सभी उपकरण पूरी तरह सुरक्षित हैं। नीचे{' '}
                  <strong>पुनः प्रयास करें</strong> दबाएं या <strong>होम</strong> पर लौटें।
                </>
              ) : (
                <>
                  Your saved data and all other tools remain safe. Select{' '}
                  <strong>Retry</strong> below or return to <strong>Home</strong>.
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={this.handleRetry}
              className="min-h-[42px] px-5 rounded-full neu-key-orange text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{isHi ? 'पुनः प्रयास करें' : 'Retry'}</span>
            </button>
            {this.props.onGoHome && (
              <button
                type="button"
                onClick={() => {
                  this.handleRetry();
                  this.props.onGoHome?.();
                }}
                className="min-h-[42px] px-5 rounded-full neu-key text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Home className="w-3.5 h-3.5" />
                <span>{isHi ? 'होम पर जाएं' : 'Go Home'}</span>
              </button>
            )}
          </div>

          {/* Technical error tucked away cleanly so normal users aren't confused */}
          <details className="text-left neu-inset rounded-xl px-3.5 py-2 text-[11px] text-slate-500 dark:text-slate-400">
            <summary className="cursor-pointer font-semibold flex items-center justify-between gap-2 select-none">
              <span>{isHi ? 'तकनीकी विवरण (वैकल्पिक)' : 'Technical details (optional)'}</span>
              <ChevronDown className="w-3.5 h-3.5 shrink-0" />
            </summary>
            <p className="font-mono mt-1.5 break-words text-slate-600 dark:text-slate-300">
              {this.state.errorMessage}
            </p>
          </details>
        </div>
      </div>
    );
  }
}
