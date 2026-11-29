import type { FontFamilyOption, PlatformSettings, TemplateId } from '../shared/types';

export interface ConferencingTemplateConfig {
  id: TemplateId;
  name: string;
  shortLabel: string;
  tagline: string;
  disclosureNote: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  lightSurfaceBg: string;
  lightCardBg: string;
  lightBorder: string;
  darkRoomBg: string;
  darkTileBg: string;
  darkToolbarBg: string;
  darkBorder: string;
  dangerColor: string;
  buttonRadiusClass: string;
  cardRadiusClass: string;
  fontFamily: FontFamilyOption;
}

export const CONFERENCING_TEMPLATES: Record<TemplateId, ConferencingTemplateConfig> = {
  zoom: {
    id: 'zoom',
    name: 'Zoom Workplace',
    shortLabel: 'Zoom',
    tagline: 'Crisp blue enterprise meetings with streamlined controls',
    disclosureNote: 'Visual layout inspired by Zoom Workplace. Operated independently by platform owner.',
    primaryColor: '#0B5CFF',
    secondaryColor: '#0E71EB',
    accentColor: '#2D8CFF',
    lightSurfaceBg: '#F6F8FC',
    lightCardBg: '#FFFFFF',
    lightBorder: '#E2E8F0',
    darkRoomBg: '#16181D',
    darkTileBg: '#22252D',
    darkToolbarBg: '#1D1F26',
    darkBorder: '#313540',
    dangerColor: '#E02828',
    buttonRadiusClass: 'rounded-xl',
    cardRadiusClass: 'rounded-2xl',
    fontFamily: 'Plus Jakarta Sans',
  },
  teams: {
    id: 'teams',
    name: 'Microsoft Teams',
    shortLabel: 'Microsoft Teams',
    tagline: 'Structured indigo workspace designed for corporate briefings',
    disclosureNote: 'Visual layout inspired by Microsoft Teams. Operated independently by platform owner.',
    primaryColor: '#5B5FC7',
    secondaryColor: '#4F52B2',
    accentColor: '#7F85F5',
    lightSurfaceBg: '#F5F5F8',
    lightCardBg: '#FFFFFF',
    lightBorder: '#E0E0E8',
    darkRoomBg: '#1A191E',
    darkTileBg: '#26252C',
    darkToolbarBg: '#212026',
    darkBorder: '#35343E',
    dangerColor: '#C4314B',
    buttonRadiusClass: 'rounded-md',
    cardRadiusClass: 'rounded-xl',
    fontFamily: 'Manrope',
  },
  meet: {
    id: 'meet',
    name: 'Google Meet',
    shortLabel: 'Google Meet',
    tagline: 'Clean minimalist invitation and rounded action controls',
    disclosureNote: 'Visual layout inspired by Google Meet. Operated independently by platform owner.',
    primaryColor: '#1A73E8',
    secondaryColor: '#188038',
    accentColor: '#1E8E3E',
    lightSurfaceBg: '#F8F9FA',
    lightCardBg: '#FFFFFF',
    lightBorder: '#DADCE0',
    darkRoomBg: '#202124',
    darkTileBg: '#2D2E31',
    darkToolbarBg: '#202124',
    darkBorder: '#3C4043',
    dangerColor: '#EA4335',
    buttonRadiusClass: 'rounded-full',
    cardRadiusClass: 'rounded-2xl',
    fontFamily: 'Outfit',
  },
  voov: {
    id: 'voov',
    name: 'VooV Meeting',
    shortLabel: 'VooV Meeting',
    tagline: 'High-clarity azure interface built for global executive calls',
    disclosureNote: 'Visual layout inspired by VooV Meeting. Operated independently by platform owner.',
    primaryColor: '#006EFF',
    secondaryColor: '#0052D9',
    accentColor: '#00A4FF',
    lightSurfaceBg: '#F3F7FC',
    lightCardBg: '#FFFFFF',
    lightBorder: '#DCE5F2',
    darkRoomBg: '#12161F',
    darkTileBg: '#1C2230',
    darkToolbarBg: '#171C28',
    darkBorder: '#2A3346',
    dangerColor: '#E34D59',
    buttonRadiusClass: 'rounded-lg',
    cardRadiusClass: 'rounded-xl',
    fontFamily: 'Public Sans',
  },
};

export const TEMPLATE_LIST: ConferencingTemplateConfig[] = [
  CONFERENCING_TEMPLATES.zoom,
  CONFERENCING_TEMPLATES.teams,
  CONFERENCING_TEMPLATES.meet,
  CONFERENCING_TEMPLATES.voov,
];

export const DEFAULT_PLATFORM_SETTINGS: PlatformSettings = {
  platformName: 'ConnectSphere',
  operatorDisclosure:
    'Operated by ConnectSphere Enterprise Services. Visual templates are selectable interface skins only and do not imply affiliation with third-party providers.',
  selectedTemplate: 'zoom',
  useCustomBranding: false,
  customLogoDataUrl: '',
  primaryColor: '#0B5CFF',
  secondaryColor: '#0E71EB',
  accentColor: '#2D8CFF',
  fontFamily: 'Plus Jakarta Sans',
  telegramPrimaryEnabled: true,
  telegramSecondaryEnabled: true,
};

export const FONT_OPTIONS: FontFamilyOption[] = [
  'Plus Jakarta Sans',
  'Manrope',
  'Outfit',
  'DM Sans',
  'Public Sans',
];

export const BOOTSTRAPPED_ADMIN_EMAIL = 'lucas.fosiaudio@gmail.com';
