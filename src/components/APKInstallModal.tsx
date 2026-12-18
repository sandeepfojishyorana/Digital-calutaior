import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { LanguageCode } from '../types/calculator';
import { AppLogo } from './AppLogo';

interface APKInstallModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNotify: (msg: string, type?: 'info' | 'error' | 'success') => void;
  language?: LanguageCode;
}

const APK_SIZE_LABEL = '8.2 MB';

export const APKInstallModal: React.FC<APKInstallModalProps> = ({
  isOpen,
  onClose,
  onNotify,
  language = 'en',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [copiedType, setCopiedType] = useState<'share' | 'dev' | null>(null);
  const [selectedUrlType, setSelectedUrlType] = useState<'share' | 'dev'>('share');
  const [qrCodeUrl, setQrCodeUrl] = useState<string>('');
  const [downloadingApk, setDownloadingApk] = useState<boolean>(false);

  const isHi = language === 'hi';
  const originUrl = typeof window !== 'undefined' ? window.location.origin : '';
  const shareUrl = 'https://ais-pre-jc6m3zrwufbvm7hnm645p7-528812909426.asia-east1.run.app';
  const devUrl = originUrl || 'https://ais-dev-jc6m3zrwufbvm7hnm645p7-528812909426.asia-east1.run.app';
  const activeUrl = selectedUrlType === 'share' ? shareUrl : devUrl;

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (isOpen) {
      QRCode.toDataURL(activeUrl, {
        width: 260,
        margin: 2,
        color: { dark: '#0f172a', light: '#ffffff' },
      })
        .then((url) => setQrCodeUrl(url))
        .catch(() => {});
    }
  }, [isOpen, activeUrl]);

  if (!isOpen) return null;

  const handleCopy = async (text: string, type: 'share' | 'dev') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(type);
      onNotify(isHi ? 'लिंक कॉपी हो गया!' : 'Link copied to clipboard!', 'success');
      setTimeout(() => setCopiedType(null), 2500);
    } catch {
      onNotify(isHi ? 'क्लिपबोर्ड उपलब्ध नहीं है' : 'Clipboard unavailable', 'error');
    }
  };

  const handleInstallClick = async () => {
    if (isInstallable) {
      const success = await install();
      if (success) {
        onNotify(
          isHi ? 'ऐप सफलतापूर्वक इंस्टॉल हो गया!' : 'App installed successfully on your device!',
          'success'
        );
        onClose();
      }
    }
  };

  const handleDirectApkDownload = async () => {
    if (downloadingApk) return;
    setDownloadingApk(true);
    try {
      const res = await fetch('/Digital-Calculator.apk', { cache: 'no-store' });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const buffer = await res.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      if (bytes.length < 1000 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
        throw new Error('APK file unavailable on this host');
      }
      const apkBlob = new Blob([buffer], {
        type: 'application/vnd.android.package-archive',
      });
      const blobUrl = URL.createObjectURL(apkBlob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = 'Digital-Calculator.apk';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
      onNotify(
        isHi ? 'Digital-Calculator.apk डाउनलोड शुरू हो गया!' : 'Digital-Calculator.apk download started!',
        'success'
      );
    } catch {
      onNotify(isHi ? 'डायरेक्ट डाउनलोड खुल रहा है...' : 'Opening direct download...', 'info');
      window.location.href = '/Digital-Calculator.apk';
    } finally {
      setDownloadingApk(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={isHi ? 'ऐप इंस्टॉल और Android APK' : 'Install App & Android APK'}
    >
      <div className="relative w-full max-w-lg max-h-[92vh] overflow-y-auto neu-card rounded-3xl p-5 sm:p-6 shadow-2xl border border-orange-500/20 space-y-4 bg-[var(--neu-bg)] dark:bg-slate-900 text-slate-900 dark:text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200/70 dark:border-white/10 pb-3.5">
          <div className="flex items-center gap-3">
            <AppLogo className="w-10 h-10 shadow-md rounded-xl" size={40} />
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-tight">
                {isHi ? 'मोबाइल ऐप इंस्टॉल करें' : 'Install Mobile App'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isHi
                  ? 'Android APK डाउनलोड करें या होम स्क्रीन पर जोड़ें'
                  : 'Download Android APK or add to home screen'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isHi ? 'बंद करें' : 'Close modal'}
            className="min-h-[36px] min-w-[36px] rounded-full neu-key flex items-center justify-center text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        {/* Direct Android APK Download */}
        <div className="p-4 rounded-2xl bg-gradient-to-r from-orange-500/15 via-amber-500/15 to-orange-500/10 border border-orange-500/35 shadow-sm space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-orange-600 dark:text-orange-400 font-bold text-sm">
              <Download className="w-4.5 h-4.5 shrink-0" />
              <span>{isHi ? 'Android APK डाउनलोड' : 'Direct Android APK'}</span>
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-orange-500 text-white">
              {APK_SIZE_LABEL}
            </span>
          </div>
          <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
            {isHi
              ? 'सीधे अपने Android फ़ोन में Digital-Calculator.apk डाउनलोड और इंस्टॉल करें।'
              : 'Download the Android APK directly to install Digital Calculator Pro on any Android phone.'}
          </p>
          <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/35 text-[11px] leading-relaxed text-amber-900 dark:text-amber-200">
            {isHi ? (
              <>
                <strong>नोट:</strong> यह मौजूदा APK पुराना बिल्ड (<code>com.digitalcalculator.game</code>) है जिसमें <strong>AdMob प्लगइन शामिल नहीं</strong> है। विज्ञापन टेस्ट करने के लिए GitHub Actions या Android Studio से नया APK बिल्ड करके इंस्टॉल करें।
              </>
            ) : (
              <>
                <strong>Note:</strong> This prebuilt APK is the legacy build (<code>com.digitalcalculator.game</code>) and does <strong>not</strong> include the AdMob plugin. Build a fresh APK via GitHub Actions or Android Studio to test AdMob banners.
              </>
            )}
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <button
              type="button"
              onClick={() => void handleDirectApkDownload()}
              disabled={downloadingApk}
              className="flex-1 min-h-[46px] rounded-xl neu-key-orange text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer shadow-md hover:brightness-105 active:scale-[0.98] transition-all disabled:opacity-70"
            >
              <Download className="w-4.5 h-4.5" />
              <span>
                {downloadingApk
                  ? isHi
                    ? `तैयार हो रहा है (${APK_SIZE_LABEL})...`
                    : `Preparing APK (${APK_SIZE_LABEL})...`
                  : isHi
                  ? 'Digital-Calculator.apk डाउनलोड करें'
                  : 'Download Digital-Calculator.apk'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                const directApkUrl = `${originUrl}/Digital-Calculator.apk`;
                void navigator.clipboard.writeText(directApkUrl).then(() => {
                  onNotify(
                    isHi ? 'APK डाउनलोड लिंक कॉपी हो गया!' : 'Direct APK link copied!',
                    'success'
                  );
                });
              }}
              className="min-h-[46px] px-4 rounded-xl neu-key text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{isHi ? 'लिंक कॉपी' : 'Copy Link'}</span>
            </button>
          </div>
        </div>

        {/* Instant Web App (PWA) Install */}
        <div className="p-4 rounded-2xl bg-slate-500/5 border border-slate-300/40 dark:border-white/10 space-y-3">
          <div className="flex items-center gap-2 text-slate-900 dark:text-white font-bold text-xs sm:text-sm">
            <Smartphone className="w-4.5 h-4.5 text-orange-500 shrink-0" />
            <span>
              {isHi
                ? 'होम स्क्रीन पर तुरंत इंस्टॉल करें (PWA)'
                : 'Instant Home Screen Install (PWA)'}
            </span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            {isHi
              ? 'बिना बड़ी फ़ाइल डाउनलोड किए इसे Chrome या Safari से सीधे ऑफ़लाइन-रेडी ऐप की तरह इंस्टॉल करें।'
              : 'Install directly from your browser for a fast, full-screen, offline-ready experience without downloading an installer.'}
          </p>

          {isInstallable && !isInstalled && (
            <button
              type="button"
              onClick={handleInstallClick}
              className="w-full min-h-[44px] rounded-xl neu-key-orange text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer shadow-md"
            >
              <Download className="w-4 h-4" />
              <span>{isHi ? 'इस डिवाइस पर इंस्टॉल करें' : 'Install App On This Device'}</span>
            </button>
          )}

          {isInstalled && (
            <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-400 text-xs font-semibold flex items-center gap-2">
              <Check className="w-4 h-4" />
              <span>
                {isHi
                  ? 'ऐप पहले से इंस्टॉल्ड मोड में चल रहा है।'
                  : 'App is already running in installed standalone mode.'}
              </span>
            </div>
          )}

          {isIOS && (
            <div className="text-xs text-slate-600 dark:text-slate-400 p-2.5 neu-inset rounded-xl">
              {isHi ? (
                <>
                  iPhone: Safari में <strong>Share</strong> बटन दबाकर{' '}
                  <strong>&ldquo;Add to Home Screen&rdquo;</strong> चुनें।
                </>
              ) : (
                <>
                  iPhone: Tap <strong>Share</strong> in Safari and choose{' '}
                  <strong>&ldquo;Add to Home Screen&rdquo;</strong>.
                </>
              )}
            </div>
          )}
        </div>

        {/* Shareable QR Code */}
        <div className="neu-inset rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 border-b border-slate-200/60 dark:border-white/10 pb-2.5">
            <span className="text-xs font-bold text-slate-900 dark:text-white">
              {isHi ? 'मोबाइल पर खोलने के लिए स्कैन करें' : 'Scan to Open on Mobile'}
            </span>
            <div className="flex items-center gap-1 bg-slate-200/50 dark:bg-white/5 p-0.5 rounded-lg text-[11px]">
              <button
                type="button"
                onClick={() => setSelectedUrlType('share')}
                className={`px-2.5 py-1 rounded-md font-semibold transition-all cursor-pointer ${
                  selectedUrlType === 'share'
                    ? 'bg-orange-500 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {isHi ? 'शेयर URL' : 'Shared URL'}
              </button>
              <button
                type="button"
                onClick={() => setSelectedUrlType('dev')}
                className={`px-2.5 py-1 rounded-md font-semibold transition-all cursor-pointer ${
                  selectedUrlType === 'dev'
                    ? 'bg-orange-500 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {isHi ? 'लाइव URL' : 'Current URL'}
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
            {qrCodeUrl ? (
              <img
                src={qrCodeUrl}
                alt={isHi ? 'मोबाइल QR कोड' : 'Scan to open on mobile'}
                className="w-28 h-28 object-contain rounded-xl bg-white p-2 shadow shrink-0"
              />
            ) : (
              <div className="w-28 h-28 rounded-xl bg-white flex items-center justify-center shrink-0">
                <Smartphone className="w-8 h-8 text-slate-400" />
              </div>
            )}
            <div className="space-y-2 flex-1 min-w-0 w-full">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 block truncate">
                {activeUrl}
              </span>
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <button
                  type="button"
                  onClick={() => handleCopy(activeUrl, selectedUrlType)}
                  className="min-h-[34px] px-3 rounded-lg neu-key text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedType === selectedUrlType ? (
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {copiedType === selectedUrlType
                      ? isHi
                        ? 'कॉपी हुआ!'
                        : 'Copied!'
                      : isHi
                      ? 'लिंक कॉपी'
                      : 'Copy Link'}
                  </span>
                </button>
                <a
                  href={activeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[34px] px-3 rounded-lg neu-key text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{isHi ? 'नए टैब में खोलें' : 'Open Link'}</span>
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Optional PWABuilder Packaging */}
        <div className="p-3.5 rounded-2xl neu-inset flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
            <Sparkles className="w-4 h-4 text-orange-500 shrink-0" />
            <span>
              {isHi
                ? 'PWABuilder से Play Store पैकेज बनाएं'
                : 'Package for Google Play via PWABuilder'}
            </span>
          </div>
          <a
            href={`https://www.pwabuilder.com/?url=${encodeURIComponent(shareUrl)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[34px] px-3.5 rounded-xl neu-key text-xs font-semibold text-orange-600 dark:text-orange-400 inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>PWABuilder</span>
          </a>
        </div>

        {/* Close Button */}
        <div className="pt-1">
          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[40px] rounded-xl neu-key text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
          >
            {isHi ? 'बंद करें' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
};
