import { AppThemeId, APP_THEMES, ThemeConfig } from '../types/theme';

export function getTheme(themeId?: AppThemeId | string): ThemeConfig {
  if (themeId && themeId in APP_THEMES) {
    return APP_THEMES[themeId as AppThemeId];
  }
  return APP_THEMES['emerald-teal'];
}

export function applyThemeToDOM(themeId: AppThemeId | string): void {
  const theme = getTheme(themeId);
  const root = document.documentElement;

  // Set theme data attribute for CSS selectors
  root.setAttribute('data-app-theme', theme.id);

  // Set CSS custom variables
  root.style.setProperty('--color-primary', theme.primary);
  root.style.setProperty('--color-primary-hover', theme.primaryHover);
  root.style.setProperty('--color-primary-light', theme.primaryLight);
  root.style.setProperty('--color-primary-ring', theme.primaryRing);
  root.style.setProperty('--color-primary-dark', theme.primaryDark || theme.primary);
  root.style.setProperty('--color-primary-medium', theme.primaryMedium || theme.primary);
  root.style.setProperty('--color-accent', theme.accent);
  root.style.setProperty('--color-sidebar-bg', theme.sidebarBg);
  root.style.setProperty('--color-sidebar-active-bg', theme.sidebarActiveBg);
  root.style.setProperty('--color-sidebar-text', theme.sidebarText);
  root.style.setProperty('--color-sidebar-active-text', theme.sidebarActiveText);
  root.style.setProperty('--color-topbar-bg', theme.topbarBg);
  root.style.setProperty('--color-topbar-border', theme.topbarBorder);
  root.style.setProperty('--color-topbar-text', theme.topbarText || '#0f172a');
  root.style.setProperty('--color-badge-bg', theme.badgeBg);
  root.style.setProperty('--color-badge-text', theme.badgeText);

  // If dark slate, toggle dark class on html for dark mode styling
  if (theme.id === 'dark-slate') {
    root.classList.add('dark-theme');
  } else {
    root.classList.remove('dark-theme');
  }
}
