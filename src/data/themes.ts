import type { SiteLocale } from "./i18n";

export type SiteThemeId = "mist" | "lotus" | "dew";

export interface SiteThemeDefinition {
  id: SiteThemeId;
  swatch: string;
  surfaceSwatch: string;
  label: Record<SiteLocale, string>;
  note: Record<SiteLocale, string>;
}

export const SITE_THEMES: SiteThemeDefinition[] = [
  {
    id: "mist",
    swatch: "#1B627B",
    surfaceSwatch: "#F4F8FA",
    label: {
      vi: "Thanh Tịnh",
      en: "Morning Mist",
      my: "နံနက်မြူ",
    },
    note: {
      vi: "Trắng sáng · Xanh hồ thanh nhẹ",
      en: "Pure white · Still celadon-blue",
      my: "ဖြူစင်အေးမြ · ရေပြင်ပြာ",
    },
  },
  {
    id: "lotus",
    swatch: "#3B5288",
    surfaceSwatch: "#F6F7FB",
    label: {
      vi: "Sen Trắng",
      en: "White Lotus",
      my: "ကြာဖြူ",
    },
    note: {
      vi: "Giấy trắng · Xanh chàm tĩnh lặng",
      en: "Gallery white · Quiet indigo ink",
      my: "ကြည်လင်ဖြူ · မဲနယ်ပြာ",
    },
  },
  {
    id: "dew",
    swatch: "#1F6E5B",
    surfaceSwatch: "#F3F8F6",
    label: {
      vi: "Sương Trúc",
      en: "Bamboo Dew",
      my: "ဝါးနှင်း",
    },
    note: {
      vi: "Ánh sáng sớm · Ngọc bích dịu mắt",
      en: "Daylight white · Fresh jade mist",
      my: "နံနက်အလင်း · ကျောက်စိမ်းစိမ်း",
    },
  },
];

const THEME_STORAGE_KEY = "vipassana_bhavana_theme";

export function loadSavedTheme(): SiteThemeId {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === "mist" || saved === "lotus" || saved === "dew") {
      return saved;
    }
  } catch {
    // Ignore storage errors in restricted iframes
  }
  return "mist";
}

export function saveThemePreference(theme: SiteThemeId): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage errors
  }
}
