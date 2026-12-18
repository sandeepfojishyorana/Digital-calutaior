import React from 'react';
import { BannerRuntimeState, isAdAllowedForZone } from '../engines/admobEngine';
import { AdAllowedZone, AdminAdSettings } from '../types/calculator';

interface AdMobBannerSlotProps {
  zone: AdAllowedZone;
  adSettings: AdminAdSettings;
  bannerState: BannerRuntimeState;
}

/**
 * Reserves explicit bottom space separated from interactive tool buttons ONLY when
 * a real native Google AdMob banner is actively loaded on an Ads-Enabled Zone.
 * Never renders fake/mock ads on web or when ads fail/are disabled.
 */
export const AdMobBannerSlot: React.FC<AdMobBannerSlotProps> = ({
  zone,
  adSettings,
  bannerState,
}) => {
  const decision = isAdAllowedForZone(zone, adSettings);

  if (
    !decision.allowed ||
    !bannerState.nativePlatform ||
    !bannerState.visible ||
    bannerState.height <= 0 ||
    bannerState.zone !== zone
  ) {
    return null;
  }

  const heightSpacerClass =
    bannerState.height >= 90
      ? 'min-h-[116px]'
      : bannerState.height >= 60
      ? 'min-h-[88px]'
      : 'min-h-[72px]';

  return (
    <div
      aria-label="Advertisement spacer"
      data-ad-zone={zone}
      className={`mt-6 pt-3 border-t border-slate-200/60 dark:border-white/5 flex flex-col items-center justify-start ${heightSpacerClass}`}
    >
      <span className="text-[11px] font-medium tracking-wide text-slate-400 dark:text-slate-500">
        Advertisement
      </span>
    </div>
  );
};
