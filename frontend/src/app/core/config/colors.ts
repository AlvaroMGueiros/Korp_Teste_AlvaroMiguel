export const colors = {
  background: '#f8fafc',
  surface: '#ffffff',
  text: '#111827',
  textMuted: '#6b7280',
  tableHeader: '#374151',
  border: '#e5e7eb',
  borderMuted: '#d1d5db',
  empty: '#9ca3af',
  primaryDark: '#164e63',
  primary: '#0e7490',
  primarySoft: '#ecfeff',
  success: '#047857',
  successSoft: '#ecfdf5',
  warning: '#92400e',
  warningStrong: '#c2410c',
  warningSoft: '#fef3c7',
  warningPale: '#fff7ed',
  danger: '#be123c',
  dangerBorder: '#f43f5e',
  dangerText: '#7f1d1d',
  dangerSoft: '#fff1f2'
} as const;

export function applyThemeColors(): void {
  const rootStyle = document.documentElement.style;

  Object.entries(colors).forEach(([name, value]) => {
    rootStyle.setProperty(`--color-${name}`, value);
  });
}
