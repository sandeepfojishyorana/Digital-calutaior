import React, { useState, useMemo, useEffect } from 'react';
import {
  ArrowLeftRight,
  Briefcase,
  Calculator,
  Calendar,
  Download,
  FlaskConical,
  History as HistoryIcon,
  Info,
  Landmark,
  Menu,
  Percent,
  Search,
  Settings as SettingsIcon,
  Sparkles,
  Star,
  Tag,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import { FinanceModuleId, LanguageCode, TabId } from '../types/calculator';
import { AppLogo } from './AppLogo';

interface NavigationDrawerProps {
  activeTab: TabId;
  scientificOpen: boolean;
  language?: LanguageCode;
  onNavigate: (tab: TabId, options?: { financeMod?: FinanceModuleId | 'hub' }) => void;
  onToggleScientific: (open: boolean) => void;
  onNotify: (msg: string, type?: 'info' | 'error' | 'success') => void;
  onOpenInstallModal?: () => void;
  isRainbowActive?: boolean;
}

interface DrawerItem {
  id: string;
  label: string;
  category: string;
  Icon: React.ComponentType<{ className?: string }>;
  action: () => void;
  isActive: boolean;
}

export const NavigationDrawer: React.FC<NavigationDrawerProps> = ({
  activeTab,
  scientificOpen,
  language = 'en',
  onNavigate,
  onToggleScientific,
  onOpenInstallModal,
  isRainbowActive,
}) => {
  const isHi = language === 'hi';
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Lock background body scroll when drawer is open
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  // Close on Escape key (Android Back / Esc)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  const items: DrawerItem[] = useMemo(
    () => [
      {
        id: 'basic',
        label: isHi ? 'कैलकुलेटर' : 'Calculator',
        category: isHi ? 'कैलकुलेटर' : 'Calculators',
        Icon: Calculator,
        action: () => {
          onToggleScientific(false);
          onNavigate('home');
        },
        isActive: activeTab === 'home' && !scientificOpen,
      },
      {
        id: 'scientific',
        label: isHi ? 'साइंटिफिक कैलकुलेटर' : 'Scientific Calculator',
        category: isHi ? 'कैलकुलेटर' : 'Calculators',
        Icon: FlaskConical,
        action: () => {
          onToggleScientific(true);
          onNavigate('home');
        },
        isActive: activeTab === 'home' && scientificOpen,
      },
      {
        id: 'percentage',
        label: isHi ? 'प्रतिशत कैलकुलेटर' : 'Percentage Calculator',
        category: isHi ? 'कैलकुलेटर' : 'Calculators',
        Icon: Percent,
        action: () => onNavigate('finance', { financeMod: 'percentage' }),
        isActive: false,
      },
      {
        id: 'date',
        label: isHi ? 'तारीख और उम्र' : 'Date & Age',
        category: isHi ? 'उपकरण' : 'Tools',
        Icon: Calendar,
        action: () => onNavigate('date'),
        isActive: activeTab === 'date',
      },
      {
        id: 'converter',
        label: isHi ? 'यूनिट कन्वर्टर' : 'Unit Converter',
        category: isHi ? 'उपकरण' : 'Tools',
        Icon: ArrowLeftRight,
        action: () => onNavigate('converter'),
        isActive: activeTab === 'converter',
      },
      {
        id: 'finance',
        label: isHi ? 'वित्त उपकरण' : 'Finance Tools',
        category: isHi ? 'वित्त' : 'Finance',
        Icon: Landmark,
        action: () => onNavigate('finance', { financeMod: 'hub' }),
        isActive: activeTab === 'finance',
      },
      {
        id: 'emi',
        label: isHi ? 'लोन / EMI कैलकुलेटर' : 'Loan / EMI Calculator',
        category: isHi ? 'वित्त' : 'Finance',
        Icon: Landmark,
        action: () => onNavigate('finance', { financeMod: 'emi' }),
        isActive: false,
      },
      {
        id: 'sip',
        label: isHi ? 'SIP कैलकुलेटर' : 'SIP Calculator',
        category: isHi ? 'वित्त' : 'Finance',
        Icon: TrendingUp,
        action: () => onNavigate('finance', { financeMod: 'sip' }),
        isActive: false,
      },
      {
        id: 'salary',
        label: isHi ? 'वेतन कैलकुलेटर' : 'Salary Calculator',
        category: isHi ? 'वित्त' : 'Finance',
        Icon: Wallet,
        action: () => onNavigate('finance', { financeMod: 'salary' }),
        isActive: false,
      },
      {
        id: 'gst',
        label: isHi ? 'GST कैलकुलेटर' : 'GST Calculator',
        category: isHi ? 'वित्त' : 'Finance',
        Icon: Percent,
        action: () => onNavigate('finance', { financeMod: 'gst' }),
        isActive: false,
      },
      {
        id: 'discount',
        label: isHi ? 'छूट कैलकुलेटर' : 'Discount Calculator',
        category: isHi ? 'वित्त' : 'Finance',
        Icon: Tag,
        action: () => onNavigate('finance', { financeMod: 'discount' }),
        isActive: false,
      },
      {
        id: 'profit_loss',
        label: isHi ? 'लाभ व हानि कैलकुलेटर' : 'Profit & Loss Calculator',
        category: isHi ? 'वित्त' : 'Finance',
        Icon: Briefcase,
        action: () => onNavigate('finance', { financeMod: 'profit_loss' }),
        isActive: false,
      },
      {
        id: 'history',
        label: isHi ? 'इतिहास' : 'History',
        category: isHi ? 'रिकॉर्ड' : 'Records',
        Icon: HistoryIcon,
        action: () => onNavigate('history'),
        isActive: activeTab === 'history',
      },
      {
        id: 'favorites',
        label: isHi ? 'पसंदीदा' : 'Favorites',
        category: isHi ? 'रिकॉर्ड' : 'Records',
        Icon: Star,
        action: () => onNavigate('converter'),
        isActive: activeTab === 'converter',
      },
      {
        id: 'settings',
        label: isHi ? 'सेटिंग्स' : 'Settings',
        category: isHi ? 'सिस्टम' : 'System',
        Icon: SettingsIcon,
        action: () => onNavigate('settings'),
        isActive: activeTab === 'settings',
      },
      {
        id: 'rainbow_3d',
        label: isHi
          ? isRainbowActive
            ? '3D इंद्रधनुष बैकग्राउंड (सक्रिय)'
            : '3D इंद्रधनुष बैकग्राउंड'
          : isRainbowActive
          ? '3D Rainbow Background (Active)'
          : '3D Rainbow Background',
        category: isHi ? 'दिखावट' : 'Appearance',
        Icon: Sparkles,
        action: () => onNavigate('settings'),
        isActive: !!isRainbowActive,
      },
      {
        id: 'apk',
        label: isHi ? 'ऐप इंस्टॉल / APK डाउनलोड' : 'Install App / APK Download',
        category: isHi ? 'सिस्टम' : 'System',
        Icon: Download,
        action: () => {
          onOpenInstallModal?.();
        },
        isActive: false,
      },
      {
        id: 'about',
        label: isHi ? 'ऐप के बारे में' : 'About App',
        category: isHi ? 'सिस्टम' : 'System',
        Icon: Info,
        action: () => onNavigate('settings'),
        isActive: activeTab === 'settings',
      },
    ],
    [
      isHi,
      activeTab,
      scientificOpen,
      onNavigate,
      onToggleScientific,
      onOpenInstallModal,
      isRainbowActive,
    ]
  );

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
    );
  }, [items, searchQuery]);

  return (
    <>
      {/* Hamburger Toggle Button */}
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        aria-label={isHi ? 'नेविगेशन मेनू खोलें' : 'Open navigation menu'}
        className="min-h-[40px] min-w-[40px] rounded-full neu-key flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer shrink-0 hover:text-orange-500 transition-colors"
      >
        <Menu className="w-5 h-5" />
      </button>

      {/* Drawer Overlay Backdrop */}
      {isOpen && (
        <div
          role="presentation"
          onClick={() => setIsOpen(false)}
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm transition-opacity duration-300"
        />
      )}

      {/* Slide-out Full-Height Side Navigation Drawer */}
      <aside
        aria-label={isHi ? 'मुख्य नेविगेशन मेनू' : 'Main Navigation Drawer'}
        className={`fixed inset-y-0 left-0 z-50 h-[100dvh] w-[85vw] max-w-[360px] bg-[var(--neu-bg)] dark:bg-slate-900 shadow-2xl transform transition-transform duration-300 ease-in-out flex flex-col border-r border-slate-200/80 dark:border-white/5 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Drawer Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200/70 dark:border-white/5 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <AppLogo className="w-9 h-9 shrink-0 shadow-md rounded-xl" size={36} />
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 dark:text-white truncate">
                Digital Calculator Pro
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {isHi ? 'प्रोफेशनल सुइट 1.0.0' : 'Professional Suite 1.0.0'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            aria-label={isHi ? 'मेनू बंद करें' : 'Close menu'}
            className="min-h-[38px] min-w-[38px] rounded-full neu-key flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer shrink-0"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        {/* Search Bar */}
        <div className="p-4 pb-2 shrink-0">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isHi ? 'उपकरण खोजें...' : 'Search tools...'}
              className="w-full min-h-[42px] pl-10 pr-3 rounded-xl neu-inset text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/40"
            />
          </div>
        </div>

        {/* Vertically Scrollable Menu Items List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-1.5 min-h-0">
          {filteredItems.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-6">
              {isHi
                ? `"${searchQuery}" से मेल खाने वाला कोई उपकरण नहीं मिला`
                : `No tools matching "${searchQuery}"`}
            </p>
          ) : (
            filteredItems.map((item) => {
              const { id, label, Icon, action, isActive } = item;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    action();
                    setIsOpen(false);
                  }}
                  className={`w-full min-h-[44px] px-3.5 rounded-2xl flex items-center gap-3 text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                    isActive
                      ? 'bg-orange-500 text-white shadow-md shadow-orange-500/25'
                      : 'neu-key hover:bg-slate-200/60 dark:hover:bg-white/5 text-slate-800 dark:text-slate-200'
                  }`}
                >
                  <Icon className={`w-4.5 h-4.5 shrink-0 ${isActive ? 'text-white' : 'text-orange-500'}`} />
                  <span className="truncate">{label}</span>
                </button>
              );
            })
          )}
        </div>

        {/* Fixed Menu Footer */}
        <div className="p-4 border-t border-slate-200/70 dark:border-white/5 space-y-2.5 text-center shrink-0">
          {onOpenInstallModal && (
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                onOpenInstallModal();
              }}
              className="w-full min-h-[40px] px-3 rounded-xl neu-key-orange text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer shadow"
            >
              <Download className="w-4 h-4" />
              <span>{isHi ? 'मोबाइल ऐप / APK इंस्टॉल करें' : 'Install Mobile App / APK'}</span>
            </button>
          )}
          <div>
            <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
              Digital Calculator Pro
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {isHi ? 'सर्वाधिकार सुरक्षित।' : 'All rights reserved.'}
            </div>
          </div>
        </div>
      </aside>
    </>
  );
};
