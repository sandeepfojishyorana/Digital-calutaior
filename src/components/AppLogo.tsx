import React, { useState } from 'react';

interface AppLogoProps {
  className?: string;
  size?: number;
}

const LOGO_SRC = '/app-logo.webp';

export const AppLogo: React.FC<AppLogoProps> = ({
  className = 'w-8 h-8 rounded-xl',
  size = 32,
}) => {
  const [imgError, setImgError] = useState(false);

  if (imgError) {
    return (
      <div
        style={{ width: size, height: size }}
        className={`bg-gradient-to-br from-blue-600 via-indigo-600 to-orange-500 text-white font-black flex items-center justify-center rounded-xl shadow-md select-none shrink-0 ${className}`}
        aria-label="Digital Calculator Pro Logo"
      >
        DC
      </div>
    );
  }

  return (
    <img
      src={LOGO_SRC}
      alt="Digital Calculator Pro Logo"
      width={size}
      height={size}
      referrerPolicy="no-referrer"
      onError={() => setImgError(true)}
      className={`object-cover rounded-xl shadow-sm shrink-0 ${className}`}
    />
  );
};
