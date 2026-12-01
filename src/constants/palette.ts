/** Identidade Tá Pago: cores de marca separadas de ação, texto e estados semânticos. */
export const BrandPalette = {
  orange: '#FF591A', charcoal: '#242220', cream: '#F5EDE0', sand: '#DDC3A5', ivory: '#FFF9F0',
} as const;

export const Palette = {
  light: {
    text: BrandPalette.charcoal, background: BrandPalette.ivory,
    canvas: BrandPalette.cream, sidebar: BrandPalette.ivory,
    backgroundElement: '#EFE4D5', backgroundSelected: '#EADCCB',
    textSecondary: '#665D52', textMuted: '#665D52', subtle: '#665D52',
    brand: BrandPalette.orange, accent: '#AD3407', accentSoft: '#FCE1CD',
    primaryAction: '#C63D08', primaryHover: '#AD3407', onPrimary: '#FFFFFF',
    border: BrandPalette.sand, borderSubtle: '#E7D9C8', controlBorder: '#8C7964', focusRing: '#C63D08',
    success: '#18794E', successSoft: '#E3F0E7', danger: '#B91C1C', dangerSoft: '#FCE8E6',
    warning: '#805000', warningSoft: '#F5E4BE',
    overlay: '#151412AA', shadow: '#24222020',
  },
  dark: {
    text: BrandPalette.ivory, background: BrandPalette.charcoal,
    canvas: '#151412', sidebar: '#1C1A18',
    backgroundElement: '#2C2926', backgroundSelected: '#37332F',
    textSecondary: '#D5C5B4', textMuted: '#B1A496', subtle: '#B1A496',
    brand: BrandPalette.orange, accent: '#FF824F', accentSoft: '#3D261C',
    primaryAction: '#C63D08', primaryHover: '#AD3407', onPrimary: '#FFFFFF',
    border: '#49423A', borderSubtle: '#37332F', controlBorder: '#968572', focusRing: '#FF824F',
    success: '#6CD6A2', successSoft: '#1D3529', danger: '#FF9C9C', dangerSoft: '#482623',
    warning: '#F0C773', warningSoft: '#3D311C',
    overlay: '#151412CC', shadow: '#15141255',
  },
} as const;
