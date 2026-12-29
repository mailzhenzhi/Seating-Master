import React from 'react';

interface AppIconProps {
  className?: string;
  size?: number;
  roundedClass?: string;
}

export const AppIcon: React.FC<AppIconProps> = ({
  className = 'w-8 h-8',
  size,
  roundedClass = 'rounded-xl',
}) => {
  const style = size ? { width: `${size}px`, height: `${size}px` } : undefined;

  return (
    <div
      style={style}
      className={`${className} ${roundedClass} bg-gradient-to-br from-blue-700 via-indigo-800 to-slate-900 text-white flex items-center justify-center shadow-md border border-white/20 shrink-0 select-none relative overflow-hidden`}
    >

      <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/10 to-white/20 pointer-events-none" />

      <svg
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-[74%] h-[74%] relative z-10 drop-shadow-xs"
      >

        <rect x="3" y="3" width="26" height="13" rx="2" fill="#064E3B" stroke="#F59E0B" strokeWidth="1" />

        <line x1="3" y1="16" x2="29" y2="16" stroke="#B45309" strokeWidth="1.2" strokeLinecap="round" />

        <rect x="6" y="5.5" width="4" height="3" rx="0.5" fill="white" fillOpacity="0.85" />
        <rect x="12" y="5.5" width="4" height="3" rx="0.5" fill="white" fillOpacity="0.85" />
        <rect x="18" y="5.5" width="4" height="3" rx="0.5" fill="white" fillOpacity="0.85" />
        <rect x="24" y="5.5" width="2" height="3" rx="0.5" fill="#FBBF24" fillOpacity="0.9" />

        <rect x="6" y="10" width="4" height="3" rx="0.5" fill="white" fillOpacity="0.85" />
        <rect x="12" y="10" width="4" height="3" rx="0.5" fill="white" fillOpacity="0.85" />
        <rect x="18" y="10" width="4" height="3" rx="0.5" fill="white" fillOpacity="0.85" />

        <rect x="5" y="18" width="11" height="2.5" rx="0.8" fill="#FBBF24" />
        <path d="M7 20.5 V28.5 M14 20.5 V28.5" stroke="#E2E8F0" strokeWidth="1.2" strokeLinecap="round" />

        <rect x="18" y="18" width="9" height="3.5" rx="1" fill="#F59E0B" />

        <path d="M19.5 21.5 V23 M25.5 21.5 V23" stroke="#E2E8F0" strokeWidth="1.2" strokeLinecap="round" />

        <rect x="17" y="23" width="11" height="2" rx="0.6" fill="#FBBF24" />

        <path d="M18.5 25 V28.5 M26.5 25 V28.5" stroke="#E2E8F0" strokeWidth="1.2" strokeLinecap="round" />
      </svg>
    </div>
  );
};
