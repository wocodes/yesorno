export interface CountryInfo {
  code: string;
  name: string;
  flag: string;
}

export function isoToFlag(code?: string): string {
  const cc = (code || 'NG').trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(cc)) return '🌍';
  return String.fromCodePoint(...[...cc].map(c => 0x1f1e6 + c.charCodeAt(0) - 65));
}

const RAW_COUNTRIES: [string, string][] = [
  ['NG', 'Nigeria'], ['GH', 'Ghana'], ['KE', 'Kenya'], ['ZA', 'South Africa'],
  ['GB', 'United Kingdom'], ['US', 'United States'], ['CA', 'Canada'], ['EG', 'Egypt'],
  ['MA', 'Morocco'], ['CM', 'Cameroon'], ['SN', 'Senegal'], ['ET', 'Ethiopia'],
  ['TZ', 'Tanzania'], ['UG', 'Uganda'], ['RW', 'Rwanda'], ['CI', 'Ivory Coast'],
  ['DZ', 'Algeria'], ['TN', 'Tunisia'], ['AO', 'Angola'], ['BW', 'Botswana'],
  ['ZM', 'Zambia'], ['ZW', 'Zimbabwe'], ['NA', 'Namibia'], ['MZ', 'Mozambique'],
  ['MW', 'Malawi'], ['BJ', 'Benin'], ['TG', 'Togo'], ['SL', 'Sierra Leone'],
  ['LR', 'Liberia'], ['GM', 'Gambia'], ['GN', 'Guinea'], ['ML', 'Mali'],
  ['BF', 'Burkina Faso'], ['NE', 'Niger'], ['TD', 'Chad'], ['CD', 'DR Congo'],
  ['CG', 'Republic of the Congo'], ['GA', 'Gabon'], ['GQ', 'Equatorial Guinea'],
  ['SD', 'Sudan'], ['SS', 'South Sudan'], ['SO', 'Somalia'], ['ER', 'Eritrea'],
  ['DJ', 'Djibouti'], ['LY', 'Libya'], ['MR', 'Mauritania'], ['CV', 'Cape Verde'],
  ['MU', 'Mauritius'], ['SC', 'Seychelles'], ['MG', 'Madagascar'], ['LS', 'Lesotho'],
  ['SZ', 'Eswatini'], ['BI', 'Burundi'], ['CF', 'Central African Republic'],
  ['GW', 'Guinea-Bissau'], ['ST', 'Sao Tome & Principe'], ['KM', 'Comoros'],
  ['IN', 'India'], ['PK', 'Pakistan'], ['BD', 'Bangladesh'], ['PH', 'Philippines'],
  ['ID', 'Indonesia'], ['MY', 'Malaysia'], ['SG', 'Singapore'], ['TH', 'Thailand'],
  ['VN', 'Vietnam'], ['JP', 'Japan'], ['KR', 'South Korea'], ['CN', 'China'],
  ['AU', 'Australia'], ['NZ', 'New Zealand'], ['DE', 'Germany'], ['FR', 'France'],
  ['IT', 'Italy'], ['ES', 'Spain'], ['PT', 'Portugal'], ['NL', 'Netherlands'],
  ['BE', 'Belgium'], ['SE', 'Sweden'], ['NO', 'Norway'], ['DK', 'Denmark'],
  ['FI', 'Finland'], ['IE', 'Ireland'], ['CH', 'Switzerland'], ['AT', 'Austria'],
  ['PL', 'Poland'], ['GR', 'Greece'], ['TR', 'Turkey'], ['UA', 'Ukraine'],
  ['RO', 'Romania'], ['CZ', 'Czechia'], ['HU', 'Hungary'], ['BG', 'Bulgaria'],
  ['HR', 'Croatia'], ['RS', 'Serbia'], ['SK', 'Slovakia'], ['IS', 'Iceland'],
  ['AE', 'United Arab Emirates'], ['SA', 'Saudi Arabia'], ['QA', 'Qatar'],
  ['KW', 'Kuwait'], ['OM', 'Oman'], ['BH', 'Bahrain'], ['JO', 'Jordan'],
  ['LB', 'Lebanon'], ['IL', 'Israel'], ['IQ', 'Iraq'], ['IR', 'Iran'],
  ['BR', 'Brazil'], ['MX', 'Mexico'], ['AR', 'Argentina'], ['CO', 'Colombia'],
  ['CL', 'Chile'], ['PE', 'Peru'], ['VE', 'Venezuela'], ['EC', 'Ecuador'],
  ['UY', 'Uruguay'], ['PY', 'Paraguay'], ['BO', 'Bolivia'], ['CR', 'Costa Rica'],
  ['PA', 'Panama'], ['DO', 'Dominican Republic'], ['JM', 'Jamaica'],
  ['TT', 'Trinidad & Tobago'], ['BB', 'Barbados'], ['BS', 'Bahamas'],
  ['GY', 'Guyana'], ['HT', 'Haiti'], ['CU', 'Cuba'], ['PR', 'Puerto Rico'],
  ['LK', 'Sri Lanka'], ['NP', 'Nepal'], ['MM', 'Myanmar'], ['KH', 'Cambodia'],
  ['TW', 'Taiwan'], ['HK', 'Hong Kong'], ['KZ', 'Kazakhstan'], ['UZ', 'Uzbekistan'],
  ['RU', 'Russia'], ['CY', 'Cyprus'], ['MT', 'Malta'], ['LU', 'Luxembourg'],
  ['EE', 'Estonia'], ['LV', 'Latvia'], ['LT', 'Lithuania'], ['SI', 'Slovenia'],
  ['AL', 'Albania'], ['BA', 'Bosnia & Herzegovina'], ['GE', 'Georgia'], ['AM', 'Armenia'],
  ['AZ', 'Azerbaijan'], ['FJ', 'Fiji'], ['PG', 'Papua New Guinea'],
];

export const COUNTRIES: CountryInfo[] = RAW_COUNTRIES.map(([code, name]) => ({
  code,
  name,
  flag: isoToFlag(code),
}));

const BY_CODE = new Map<string, CountryInfo>(COUNTRIES.map(c => [c.code, c]));

export function getCountry(code?: string): CountryInfo {
  const cc = (code || 'NG').trim().toUpperCase();
  return BY_CODE.get(cc) || { code: cc || 'NG', name: cc || 'Global', flag: isoToFlag(cc) };
}

export function isNigeria(code?: string): boolean {
  return (code || 'NG').trim().toUpperCase() === 'NG';
}

// Best-effort client timezone -> ISO country fallback if server IP geo header is absent
const TZ_TO_COUNTRY: Record<string, string> = {
  'Africa/Lagos': 'NG',
  'Africa/Accra': 'GH',
  'Africa/Nairobi': 'KE',
  'Africa/Johannesburg': 'ZA',
  'Africa/Cairo': 'EG',
  'Africa/Casablanca': 'MA',
  'Africa/Douala': 'CM',
  'Africa/Dakar': 'SN',
  'Africa/Addis_Ababa': 'ET',
  'Africa/Dar_es_Salaam': 'TZ',
  'Africa/Kampala': 'UG',
  'Africa/Kigali': 'RW',
  'Africa/Abidjan': 'CI',
  'Africa/Algiers': 'DZ',
  'Africa/Tunis': 'TN',
  'Europe/London': 'GB',
  'America/New_York': 'US',
  'America/Chicago': 'US',
  'America/Denver': 'US',
  'America/Los_Angeles': 'US',
  'America/Toronto': 'CA',
  'America/Vancouver': 'CA',
  'Europe/Berlin': 'DE',
  'Europe/Paris': 'FR',
  'Europe/Madrid': 'ES',
  'Europe/Rome': 'IT',
  'Europe/Amsterdam': 'NL',
  'Europe/Dublin': 'IE',
  'Asia/Dubai': 'AE',
  'Asia/Kolkata': 'IN',
  'Asia/Manila': 'PH',
  'Asia/Tokyo': 'JP',
  'Asia/Seoul': 'KR',
  'Asia/Singapore': 'SG',
  'Australia/Sydney': 'AU',
  'America/Sao_Paulo': 'BR',
  'America/Jamaica': 'JM',
};

export function guessCountryFromTimezone(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    if (TZ_TO_COUNTRY[tz]) return TZ_TO_COUNTRY[tz];
  } catch { /* ignore */ }
  return 'NG';
}
