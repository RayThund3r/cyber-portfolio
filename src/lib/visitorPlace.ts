// src/lib/visitorPlace.ts — where the visitor is, WITHOUT sending anything anywhere.
// Approximate place comes from the browser's own time zone and language ("Africa/Kampala" + "en-UG" → "Kampala, Uganda").
// Precise place is opt-in (the visitor taps GPS and the browser asks); it is rounded and never leaves the page.

/** "America/Argentina/Buenos_Aires" → "Buenos Aires". */
export function cityFromTimeZone(tz: string | undefined | null): string {
  if (!tz || tz === 'UTC' || tz === 'GMT' || tz.indexOf('/') < 0) return '';
  const last = tz.split('/').pop() || '';
  return last.replace(/_/g, ' ').trim();
}

/** "en-UG" → "UG" (2 letters) or ''. */
export function regionFromLocale(locale: string | undefined | null): string {
  const m = /[-_]([A-Za-z]{2})(?:$|[-_])/.exec(locale || '');
  return m ? m[1].toUpperCase() : '';
}

function countryName(region: string): string {
  if (!region) return '';
  try {
    const D = (Intl as any).DisplayNames;
    if (D) return new D(['en'], { type: 'region' }).of(region) || region;
  } catch { /* old browser */ }
  return region;
}

/** Time zone city -> ISO country. The browser language is NOT used for this: "en-GB" says how someone reads, not where they are. */
const TZ_COUNTRY: Record<string, string> = {
  Kampala: 'UG', Nairobi: 'KE', 'Dar es Salaam': 'TZ', Kigali: 'RW', Bujumbura: 'BI', Addis_Ababa: 'ET', Mogadishu: 'SO', Djibouti: 'DJ', Khartoum: 'SD', Juba: 'SS', Cairo: 'EG',
  Lagos: 'NG', Accra: 'GH', Abidjan: 'CI', Dakar: 'SN', Johannesburg: 'ZA', Maputo: 'MZ', Harare: 'ZW', Lusaka: 'ZM', Lubumbashi: 'CD', Kinshasa: 'CD', Luanda: 'AO', Windhoek: 'NA', Gaborone: 'BW', Blantyre: 'MW', Algiers: 'DZ', Tunis: 'TN', Casablanca: 'MA', Tripoli: 'LY',
  London: 'GB', Dublin: 'IE', Paris: 'FR', Berlin: 'DE', Madrid: 'ES', Rome: 'IT', Amsterdam: 'NL', Brussels: 'BE', Zurich: 'CH', Vienna: 'AT', Stockholm: 'SE', Oslo: 'NO', Copenhagen: 'DK', Helsinki: 'FI', Warsaw: 'PL', Lisbon: 'PT', Athens: 'GR', Istanbul: 'TR', Moscow: 'RU', Kyiv: 'UA',
  Dubai: 'AE', Riyadh: 'SA', Doha: 'QA', Kuwait: 'KW', Muscat: 'OM', Karachi: 'PK', Kolkata: 'IN', Calcutta: 'IN', Dhaka: 'BD', Colombo: 'LK', Kathmandu: 'NP', Bangkok: 'TH', Jakarta: 'ID', Singapore: 'SG', Kuala_Lumpur: 'MY', Manila: 'PH', 'Ho Chi Minh': 'VN', Hong_Kong: 'HK', Shanghai: 'CN', Tokyo: 'JP', Seoul: 'KR', Taipei: 'TW',
  Sydney: 'AU', Melbourne: 'AU', Perth: 'AU', Auckland: 'NZ', Toronto: 'CA', Vancouver: 'CA', New_York: 'US', Chicago: 'US', Denver: 'US', Los_Angeles: 'US', Phoenix: 'US', Mexico_City: 'MX', Sao_Paulo: 'BR', Buenos_Aires: 'AR', Bogota: 'CO', Lima: 'PE', Santiago: 'CL',
};
export function approxPlace(tz?: string | null): string {
  const city = cityFromTimeZone(tz);
  if (!city) return '';
  const key = (tz || '').split('/').pop() || '';
  const code = TZ_COUNTRY[key] || TZ_COUNTRY[city] || '';
  const country = countryName(code);
  return [city, country].filter(Boolean).join(', ');
}

/** 0.3136, 32.5811 → "0.31°N 32.58°E" (about 1 km: enough to feel local, not enough to find a door). */
export function formatCoords(lat: number, lon: number): string {
  const f = (v: number, pos: string, neg: string) => `${Math.abs(v).toFixed(2)}°${v >= 0 ? pos : neg}`;
  return `${f(lat, 'N', 'S')} ${f(lon, 'E', 'W')}`;
}
