import React from 'react';
import googleMeetLogo from '../assets/googleMeetLogo.svg';
import teamsMeetLogo from '../assets/teamsMeetLogo.svg';
import voovLogo from '../assets/voov-logo.png';
import zoomLogo from '../assets/zoomLogo.svg';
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
  darkSurface = false,
  size = 'md',
}) => {
  const heightClass = size === 'sm' ? 'h-7' : size === 'lg' ? 'h-10' : 'h-8';
  const textColor = darkSurface ? 'text-white' : 'text-slate-900';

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
    return (
      <div className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
        <img
          src={zoomLogo}
          alt="Zoom"
          className={`${heightClass} w-auto object-contain`}
        />
        <span className={`text-base font-bold tracking-tight ${textColor}`}>Zoom</span>
      </div>
    );
  }

  if (templateId === 'teams') {
    return (
      <div className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
        <img
          src={teamsMeetLogo}
          alt="Microsoft Teams"
          className={`${heightClass} w-auto object-contain`}
        />
        <span className={`text-base font-bold tracking-tight ${textColor}`}>Microsoft Teams</span>
      </div>
    );
  }

  if (templateId === 'meet') {
    return (
      <div className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
        <img
          src={googleMeetLogo}
          alt="Google Meet"
          className={`${heightClass} w-auto object-contain`}
        />
        <span className={`text-base font-bold tracking-tight ${textColor}`}>Google Meet</span>
      </div>
    );
  }

  // VooV Meeting
  return (
    <div className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <img
        src={voovLogo}
        alt="VooV Meeting"
        className={`${heightClass} w-auto object-contain`}
      />
      <span className={`text-base font-bold tracking-tight ${textColor}`}>VooV Meeting</span>
    </div>
  );
};