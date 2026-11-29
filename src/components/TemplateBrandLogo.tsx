import React from 'react';
import type { TemplateId } from '../shared/types';

interface TemplateBrandLogoProps {
  templateId: TemplateId;
  platformName: string;
  customLogoDataUrl?: string;
  primaryColor?: string;
  darkSurface?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export const TemplateBrandLogo: React.FC<TemplateBrandLogoProps> = ({
  templateId,
  platformName,
  customLogoDataUrl,
  primaryColor,
  darkSurface = false,
  size = 'md',
}) => {
  const heightClass = size === 'sm' ? 'h-7' : size === 'lg' ? 'h-10' : 'h-8';
  const textColor = darkSurface ? 'text-white' : 'text-slate-900';
  const mutedColor = darkSurface ? 'text-slate-400' : 'text-slate-500';

  if (customLogoDataUrl) {
    return (
      <div className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
        <img
          src={customLogoDataUrl}
          alt={platformName}
          referrerPolicy="no-referrer"
          className={`${heightClass} w-auto max-w-[160px] object-contain rounded`}
        />
        <span className={`text-sm font-semibold tracking-tight ${textColor}`}>{platformName}</span>
      </div>
    );
  }

  if (templateId === 'zoom') {
    const fill = primaryColor || '#0B5CFF';
    return (
      <div className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
        <svg viewBox="0 0 36 36" className={heightClass} aria-hidden="true">
          <rect width="36" height="36" rx="9" fill={fill} />
          <path
            d="M8.5 13.5C8.5 12.12 9.62 11 11 11H19.5C20.88 11 22 12.12 22 13.5V22.5C22 23.88 20.88 25 19.5 25H11C9.62 25 8.5 23.88 8.5 22.5V13.5Z"
            fill="#FFFFFF"
          />
          <path
            d="M23.5 15.2L27.6 12.3C28.25 11.84 29.15 12.3 29.15 13.1V22.9C29.15 23.7 28.25 24.16 27.6 23.7L23.5 20.8V15.2Z"
            fill="#FFFFFF"
          />
        </svg>
        <div className="flex items-baseline gap-2">
          <span className={`text-base font-bold tracking-tight ${textColor}`}>Zoom</span>
          <span className={`text-xs font-medium ${mutedColor}`}>via {platformName}</span>
        </div>
      </div>
    );
  }

  if (templateId === 'teams') {
    const fill = primaryColor || '#5B5FC7';
    return (
      <div className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
        <svg viewBox="0 0 36 36" className={heightClass} aria-hidden="true">
          <rect width="36" height="36" rx="7" fill={fill} />
          <circle cx="24" cy="12.5" r="2.75" fill="#C7C9F8" />
          <path
            d="M21 16.5H27C27.83 16.5 28.5 17.17 28.5 18V22.5C28.5 23.88 27.38 25 26 25H22.5"
            stroke="#C7C9F8"
            strokeWidth="2.2"
            strokeLinecap="round"
            fill="none"
          />
          <rect x="8" y="10" width="13.5" height="16" rx="2.5" fill="#FFFFFF" />
          <path d="M11.75 14.5H17.75M14.75 14.5V22" stroke={fill} strokeWidth="2.2" strokeLinecap="round" />
        </svg>
        <div className="flex items-baseline gap-2">
          <span className={`text-base font-bold tracking-tight ${textColor}`}>Microsoft Teams</span>
          <span className={`text-xs font-medium ${mutedColor}`}>via {platformName}</span>
        </div>
      </div>
    );
  }

  if (templateId === 'meet') {
    return (
      <div className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
        <svg viewBox="0 0 36 36" className={heightClass} aria-hidden="true">
          <rect width="36" height="36" rx="9" fill={darkSurface ? '#2D2E31' : '#F1F3F4'} />
          <path d="M9 13.5C9 12.12 10.12 11 11.5 11H16V18H9V13.5Z" fill="#00832D" />
          <path d="M16 11H21C22.1 11 23 11.9 23 13V18H16V11Z" fill="#0066DA" />
          <path d="M9 18H16V25H11.5C10.12 25 9 23.88 9 22.5V18Z" fill="#FFBA00" />
          <path d="M16 18H23V23C23 24.1 22.1 25 21 25H16V18Z" fill="#00AC47" />
          <path d="M23 15L28 11.5V24.5L23 21V15Z" fill="#EA4335" />
        </svg>
        <div className="flex items-baseline gap-2">
          <span className={`text-base font-bold tracking-tight ${textColor}`}>Google Meet</span>
          <span className={`text-xs font-medium ${mutedColor}`}>via {platformName}</span>
        </div>
      </div>
    );
  }

  // VooV Meeting
  const voovFill = primaryColor || '#006EFF';
  return (
    <div className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <svg viewBox="0 0 36 36" className={heightClass} aria-hidden="true">
        <rect width="36" height="36" rx="8" fill={voovFill} />
        <path
          d="M9.5 13L15.2 24H18.4L12.7 13H9.5Z"
          fill="#FFFFFF"
        />
        <path
          d="M26.5 13L20.8 24H17.6L23.3 13H26.5Z"
          fill="#99D1FF"
        />
      </svg>
      <div className="flex items-baseline gap-2">
        <span className={`text-base font-bold tracking-tight ${textColor}`}>VooV Meeting</span>
        <span className={`text-xs font-medium ${mutedColor}`}>via {platformName}</span>
      </div>
    </div>
  );
};
