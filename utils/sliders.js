// Normalizes the Admin Dashboard > Settings > Whitelabel > App Slider Config payload.

const num = (value, fallback) => {
  if (value === undefined || value === null || value === '') return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
};
const pct = (value, fallback = 100) => Math.min(1, Math.max(0, num(value, fallback) / 100));
const str = (value) => (value == null ? '' : String(value));

export function isActiveSlide(slide) {
  if (!slide || typeof slide !== 'object') return false;
  const a = slide.active;
  return !(a === false || a === 'false' || a === 0 || a === '0');
}

const QUICK_STYLE_FONTS = { default: 'signature', festive: 'signature', minimal: 'sans', bold: 'bold', modern: 'sans' };

function slideFontKey(s) {
  const family = str(s.fontFamily).toLowerCase().trim();
  const style = str(s.fontStyle).toLowerCase().trim();
  // Quick style presets in the admin only rewrite `fontStyle`.
  if (family && style && family !== style && s.quickStyle && QUICK_STYLE_FONTS[s.quickStyle] === style) return style;
  return family || style || 'signature';
}

export function isLightColor(color) {
  const c = str(color).trim().toLowerCase();
  if (c === 'white') return true;
  let rgb = null;
  const hex = c.match(/^#([0-9a-f]{6})/);
  const short = c.match(/^#([0-9a-f])([0-9a-f])([0-9a-f])$/);
  const fn = c.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
  if (hex) rgb = [0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16));
  else if (short) rgb = short.slice(1).map((h) => parseInt(h + h, 16));
  else if (fn) rgb = fn.slice(1).map(Number);
  if (!rgb) return false;
  return (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255 > 0.62;
}

export function normalizeSlide(s, idx = 0, screen = 'home') {
  // Admin edits `title` but can leave stale `lines`, so `title` wins.
  const title = s.title !== undefined && s.title !== null
    ? str(s.title)
    : Array.isArray(s.lines) ? s.lines.map(str).join('\n') : '';
  const subtitle = s.subtitle !== undefined && s.subtitle !== null ? str(s.subtitle) : str(s.sub);
  const badge = str(s.badgeText || s.tag || '');
  const cta = str(s.cta);
  const bg = str(s.bg || s.image || s.image_url || '').trim();
  const front = str(s.front || s.front_image || '').trim();
  const fontKey = slideFontKey(s);

  return {
    id: str(s.id || `${screen}-${idx}`),
    bg,
    front,
    showCutout: s.showCutout !== false && Boolean(front),
    badge,
    showBadge: s.showBadge !== false && s.showTag !== false && Boolean(badge.trim()),
    badgeBg: s.badgeBg || '#6366F1',
    badgeTextColor: s.badgeTextColor || s.badgeColor || '#FFFFFF',
    title,
    showTitle: s.showTitle !== false && Boolean(title.trim()),
    titleColor: s.titleColor || '#1E1B4B',
    titleFontSize: num(s.titleFontSize ?? s.titleSize, 26),
    titleOpacity: pct(s.titleOpacity),
    subtitle,
    showSubtitle: s.showSubtitle !== false && Boolean(subtitle.trim()),
    subColor: s.subColor || s.subtitleColor || '#475569',
    subFontSize: num(s.subFontSize ?? s.subtitleSize, 12),
    subOpacity: pct(s.subOpacity),
    cta,
    showCta: s.showCta !== false && Boolean(cta.trim()),
    ctaLink: str(s.ctaLink || s.buttonLink || (screen === 'home' ? 'Rent Screen' : 'Vehicle Selection')),
    ctaBg: s.ctaBg || '#2A195C',
    ctaTextColor: s.ctaTextColor || '#FFFFFF',
    ctaFontSize: num(s.ctaFontSize, 12),
    ctaRadius: num(s.ctaRadius, 20),
    ctaOffsetX: num(s.ctaOffsetX, 0),
    ctaOffsetY: num(s.ctaOffsetY, 0),
    bgOpacity: pct(s.bgOpacity),
    bgOffsetX: num(s.bgOffsetX, 0),
    bgOffsetY: num(s.bgOffsetY, 0),
    bgScale: num(s.bgScale, 1) || 1,
    overlayColor: s.overlayColor || '#FFFFFF',
    overlayOpacity: pct(s.overlayOpacity, 65),
    cutoutRight: num(s.cutoutRight ?? s.frontRight, 0),
    cutoutBottom: num(s.cutoutBottom ?? s.frontBottom, 4),
    cutoutWidth: num(s.cutoutWidth ?? s.frontWidth, 270) || 270,
    cutoutHeight: num(s.cutoutHeight ?? s.frontHeight, 240) || 240,
    cutoutScale: num(s.cutoutScale, 1) || 1,
    depthEffect: Boolean(s.depthEffect),
    textOffsetX: num(s.textOffsetX, 14),
    textOffsetY: num(s.textOffsetY, 18),
    textWidthPercent: Math.min(100, Math.max(10, num(s.textWidthPercent, 94) || 94)),
    fontKey,
    quickStyle: s.quickStyle || 'default',
  };
}

export function parseSliderConfig(res) {
  const data = res?.data ?? res;
  if (!data || typeof data !== 'object') return null;
  const nested = data.value && typeof data.value === 'object' ? data.value : {};
  const pick = (key) => (data[key] !== undefined && data[key] !== null ? data[key] : nested[key]);
  const home = pick('home_sliders');
  const rent = pick('rent_sliders');
  if (!Array.isArray(home) && !Array.isArray(rent)) return null;
  const autoPlay = num(pick('auto_play_ms'), 4000);
  return {
    home: (Array.isArray(home) ? home : []).filter(isActiveSlide).map((s, i) => normalizeSlide(s, i, 'home')),
    rent: (Array.isArray(rent) ? rent : []).filter(isActiveSlide).map((s, i) => normalizeSlide(s, i, 'rent')),
    direction: str(pick('direction') || 'ltr').toLowerCase() === 'rtl' ? 'rtl' : 'ltr',
    autoPlayMs: autoPlay >= 1500 ? autoPlay : 4000,
    updatedAt: pick('updated_at') || null,
  };
}

export function transparentOf(color) {
  const c = String(color || '#FFFFFF').trim();
  const hex = c.match(/^#([0-9a-f]{6})$/i);
  if (hex) return `#${hex[1]}00`;
  const short = c.match(/^#([0-9a-f])([0-9a-f])([0-9a-f])$/i);
  if (short) return `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}00`;
  const rgb = c.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (rgb) return `rgba(${rgb[1]},${rgb[2]},${rgb[3]},0)`;
  return 'rgba(255,255,255,0)';
}

export function sliderTarget(link) {
  const l = String(link || '').toLowerCase();
  if (l.includes('wallet')) return 'wallet';
  if (l.includes('support') || l.includes('help')) return 'help';
  if (l.includes('map') || l.includes('swap') || l.includes('zone')) return 'map';
  if (l.includes('vehicle')) return 'vehicles';
  if (l.includes('home')) return 'home';
  if (l.includes('rent')) return 'rent';
  return 'rent';
}
