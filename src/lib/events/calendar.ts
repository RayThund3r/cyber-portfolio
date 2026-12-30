// src/lib/events/calendar.ts — the site's "world calendar": holidays, national days and awareness days the site can react to.
// Pure and offline (no news feed, no API): fixed dates, Easter computed, and a small table for moon-based dates (approximate: the real day
// can differ by one in some countries). Surprise events (a national mourning, a big sports night) are added by the owner in Admin → Site → Events.
import type { IconName } from '@/components/ui/Icon';
import { fillYearTokens } from './newYear';

export type FxName = 'confetti' | 'snow' | 'hearts' | 'lanterns' | 'stars' | 'leaves' | 'rain' | 'matrix' | 'barrel' | 'fireworks' | 'lights' | 'eggs' | 'bats' | 'petals' | 'gears' | 'pi' | 'warp' | 'flag' | 'none';
export type Scope = 'uganda' | 'africa' | 'world' | 'faith' | 'seasonal' | 'tech' | 'us' | 'custom';
export type Tone = 'celebrate' | 'solemn' | 'awareness';

export interface WorldEvent {
  id: string;
  name: string;
  scope: Scope;
  tone: Tone;
  icon: IconName;
  fx: FxName;
  /** One line for the ribbon at the top of the site. */
  ribbon: string;
  /** What the assistant says (short, warm). */
  say: string;
  /** Higher wins when several events overlap. */
  weight: number;
  /** Optional page to open from the ribbon. */
  href?: string;
  /** For moon-based dates the table is approximate. */
  approx?: boolean;
  /** Needs the owner's approval in Admin → Site → Events before the public site shows it. */
  review?: boolean;
}

interface Rule { id: string; m?: number; d?: number; /** days the window lasts, starting at (m,d) minus `lead` */ span?: number; lead?: number; easter?: number; table?: Record<number, string>; /** [hijri month, day]: used for years the table does not list (computed from the Umm al-Qura calendar, so within a day of the real sighting) */ hijri?: [number, number]; nth?: { m: number; dow: number; n: number; plus?: number }; programmer?: boolean }
interface Def extends WorldEvent { rule: Rule }

const D = (id: string, name: string, scope: Scope, tone: Tone, icon: IconName, fx: FxName, weight: number, ribbon: string, say: string, rule: Omit<Rule, 'id'>, extra: Partial<WorldEvent> = {}): Def =>
  ({ id, name, scope, tone, icon, fx, weight, ribbon, say, ...extra, rule: { id, ...rule } });

export const EVENTS: Def[] = [
  // ---- Uganda -------------------------------------------------------------
  D('ug-independence', 'Uganda Independence Day', 'uganda', 'celebrate', 'flag', 'flag', 95, 'Happy Independence Day, Uganda! 9 October. Black, yellow, red, and the crested crane.', 'Happy Independence Day, Uganda! 🇺🇬 Proud to build from Kampala. Here is to more years of making things.', { m: 10, d: 9, span: 1, lead: 1 }),
  D('ug-liberation', 'NRM Liberation Day', 'uganda', 'awareness', 'flag', 'none', 40, 'Liberation Day (26 January), a public holiday in Uganda.', 'It is Liberation Day in Uganda today, a public holiday. Orders and messages still reach us.', { m: 1, d: 26 }),
  D('ug-luwum', 'Archbishop Janani Luwum Day', 'uganda', 'solemn', 'bell', 'none', 40, 'Archbishop Janani Luwum Day (16 February), a day of remembrance in Uganda.', 'Today is Archbishop Janani Luwum Day in Uganda, a quiet day of remembrance.', { m: 2, d: 16 }),
  D('ug-womens', "International Women's Day", 'world', 'celebrate', 'heart', 'petals', 70, "Happy International Women's Day, to the women who build, fix, design and lead.", "Happy International Women's Day! Hats off to every woman building something.", { m: 3, d: 8 }),
  D('ug-labour', 'Labour Day', 'world', 'celebrate', 'wrench', 'gears', 55, 'Happy Labour Day. Rest well, makers and fixers.', 'Happy Labour Day! Rest up if you can. The work will still be there tomorrow.', { m: 5, d: 1 }),
  D('africa-day', 'Africa Day', 'africa', 'celebrate', 'compass', 'stars', 75, 'Happy Africa Day. Built in Africa, for the world.', 'Happy Africa Day! Built in Africa, for the world.', { m: 5, d: 25 }),
  D('ug-martyrs', 'Uganda Martyrs Day', 'uganda', 'solemn', 'bell', 'none', 85, 'Uganda Martyrs Day (3 June). Namugongo remembers. Please travel safely.', 'Today is Uganda Martyrs Day. Many are making the pilgrimage to Namugongo. Travel safely, and peace to you.', { m: 6, d: 3 }),
  D('ug-heroes', 'National Heroes Day', 'uganda', 'celebrate', 'star', 'none', 60, 'National Heroes Day (9 June). We honour those who served Uganda.', 'It is National Heroes Day in Uganda. We honour those who served this country.', { m: 6, d: 9 }),
  // ---- Faith (moving) ------------------------------------------------------
  D('ramadan', 'Ramadan', 'faith', 'awareness', 'star', 'lanterns', 50, 'Ramadan Mubarak. Replies may be slower around sunset.', 'Ramadan Mubarak! Wishing you a blessed month. We may reply a little slower around sunset.', { span: 30, hijri: [9, 1], table: { 2026: '02-18', 2027: '02-08', 2028: '01-28', 2029: '01-16', 2030: '01-05' } }, { approx: true }),
  D('eid-fitr', 'Eid al-Fitr', 'faith', 'celebrate', 'star', 'lanterns', 90, 'Eid Mubarak! Wishing you joy and peace.', 'Eid Mubarak! Wishing you and your family joy and peace.', { span: 3, hijri: [10, 1], table: { 2026: '03-20', 2027: '03-09', 2028: '02-26', 2029: '02-14', 2030: '02-04' } }, { approx: true }),
  D('eid-adha', 'Eid al-Adha', 'faith', 'celebrate', 'star', 'lanterns', 90, 'Eid al-Adha Mubarak. Blessings to you and yours.', 'Eid al-Adha Mubarak! Blessings to you and yours.', { span: 3, hijri: [12, 10], table: { 2026: '05-27', 2027: '05-16', 2028: '05-05', 2029: '04-24', 2030: '04-13' } }, { approx: true }),
  D('good-friday', 'Good Friday', 'faith', 'solemn', 'bell', 'none', 80, 'Good Friday. A quiet day for many; wishing you a peaceful one.', 'Wishing you a peaceful Good Friday.', { easter: -2 }),
  D('easter', 'Easter', 'faith', 'celebrate', 'gift', 'eggs', 88, 'Happy Easter! Wishing you a joyful weekend.', 'Happy Easter! Wishing you a joyful weekend with the people you love.', { easter: 0, span: 2 }),
  D('diwali', 'Diwali', 'faith', 'celebrate', 'spark', 'lanterns', 65, 'Happy Diwali, the festival of lights.', 'Happy Diwali! May your year be bright.', { span: 3, table: { 2026: '11-08', 2027: '10-29', 2028: '10-17', 2029: '11-05', 2030: '10-26' } }, { approx: true }),
  D('lunar-new-year', 'Lunar New Year', 'faith', 'celebrate', 'gift', 'lanterns', 65, 'Happy Lunar New Year! Wishing you luck and prosperity.', 'Happy Lunar New Year! Wishing you luck and prosperity.', { span: 3, table: { 2026: '02-17', 2027: '02-06', 2028: '01-26', 2029: '02-13', 2030: '02-03' } }, { approx: true }),
  // ---- World & seasonal ----------------------------------------------------
  D('year-end', 'Year-end', 'seasonal', 'celebrate', 'star', 'stars', 70, 'Closing out {year}. {ny} starts {when}.', 'These are the last days of {year}. Thank you for being part of it. {ny} starts {when}, so what would you like to build or fix next?', { m: 12, d: 28, span: 3 }),
  D('new-year', 'New Year', 'seasonal', 'celebrate', 'spark', 'fireworks', 99, 'Welcome {ny}! New year, new builds.', 'Welcome {ny}! New year, new builds. What are we making?', { m: 12, d: 31, span: 3 }),
  D('valentine', "Valentine's Day", 'seasonal', 'celebrate', 'heart', 'hearts', 60, "Happy Valentine's Day. Show someone some love today.", "Happy Valentine's Day! Show someone some love, even a small message counts.", { m: 2, d: 13, span: 2 }),
  D('earth-day', 'Earth Day', 'world', 'awareness', 'compass', 'leaves', 45, 'Earth Day. Repair, reuse, keep devices out of the bin.', 'It is Earth Day! Fun fact: repairing a device is almost always greener than replacing it.', { m: 4, d: 22 }),
  D('env-day', 'World Environment Day', 'world', 'awareness', 'compass', 'leaves', 40, 'World Environment Day (5 June). Repair before you replace.', 'It is World Environment Day. Repairing before replacing is one of the easiest green habits.', { m: 6, d: 5 }),
  D('mandela', 'Mandela Day', 'world', 'awareness', 'heart', 'none', 40, 'Mandela Day (18 July). Do something good for 67 minutes.', 'It is Mandela Day. Do something good for someone for 67 minutes.', { m: 7, d: 18 }),
  D('youth-day', 'International Youth Day', 'world', 'celebrate', 'spark', 'stars', 40, 'International Youth Day (12 August). Young builders, this is for you.', 'Happy International Youth Day! Young builders, this one is for you.', { m: 8, d: 12 }),
  D('peace-day', 'International Day of Peace', 'world', 'awareness', 'heart', 'none', 40, 'International Day of Peace (21 September).', 'It is the International Day of Peace. A kind word costs nothing.', { m: 9, d: 21 }),
  D('mental-health', 'World Mental Health Day', 'world', 'awareness', 'heart', 'none', 45, 'World Mental Health Day (10 October). Check in on someone, and on yourself.', 'It is World Mental Health Day. Check in on someone today, and on yourself too.', { m: 10, d: 10 }),
  D('halloween', 'Halloween', 'seasonal', 'celebrate', 'terminal', 'bats', 50, 'Spooky season. Beware of unplugged chargers.', 'Happy Halloween! The scariest thing in tech: "it worked yesterday".', { m: 10, d: 28, span: 4 }),
  D('christmas', 'Christmas', 'seasonal', 'celebrate', 'gift', 'lights', 92, 'Merry Christmas! Wishing you peace, joy and good food.', 'Merry Christmas! Wishing you peace, joy and a lot of good food.', { m: 12, d: 20, span: 7 }),
  D('boxing', 'Boxing Day', 'seasonal', 'celebrate', 'gift', 'none', 50, 'Boxing Day. Enjoy the rest, we are back soon.', 'Happy Boxing Day! Rest up.', { m: 12, d: 26 }),
  // ---- More Uganda (public holidays show by default; the rest wait for approval) ----
  D('easter-monday', 'Easter Monday', 'uganda', 'celebrate', 'gift', 'none', 60, 'Easter Monday, a public holiday in Uganda. Enjoy the long weekend.', 'It is Easter Monday, a public holiday in Uganda. Replies may be slower today.', { easter: 1 }),
  D('ug-mothers', "Mother's Day", 'world', 'celebrate', 'heart', 'petals', 55, "Happy Mother's Day to every mother, and to everyone who mothers.", "Happy Mother's Day! Call your mum if you can.", { nth: { m: 5, dow: 0, n: 2 } }),
  D('ug-fathers', "Father's Day", 'world', 'celebrate', 'heart', 'none', 50, "Happy Father's Day to the dads and father figures.", "Happy Father's Day!", { nth: { m: 6, dow: 0, n: 3 } }),
  D('world-refugee', 'World Refugee Day', 'world', 'awareness', 'heart', 'none', 45, 'World Refugee Day (20 June). Uganda hosts more refugees than almost any country in Africa.', 'It is World Refugee Day. Uganda is one of the largest refugee-hosting countries in Africa.', { m: 6, d: 20 }),
  D('world-aids', 'World AIDS Day', 'world', 'awareness', 'heart', 'none', 45, 'World AIDS Day (1 December). Know your status, support each other.', 'It is World AIDS Day. Know your status and support each other.', { m: 12, d: 1 }),
  D('human-rights', 'Human Rights Day', 'world', 'awareness', 'compass', 'none', 35, 'Human Rights Day (10 December).', 'It is Human Rights Day.', { m: 12, d: 10 }, { review: true }),
  D('islamic-new-year', 'Islamic New Year', 'faith', 'awareness', 'star', 'none', 55, 'Happy Islamic New Year. A blessed start to the year.', 'Happy Islamic New Year! Wishing you a blessed year.', { hijri: [1, 1], table: { 2026: '06-16', 2027: '06-06', 2028: '05-26', 2029: '05-15', 2030: '05-05' } }, { approx: true, review: true }),
  D('mawlid', 'Maulid (Mawlid an-Nabi)', 'faith', 'awareness', 'star', 'none', 55, 'Maulid. Wishing our Muslim friends a blessed day.', 'Wishing you a blessed Maulid.', { hijri: [3, 12], table: { 2026: '08-25', 2027: '08-14', 2028: '08-03', 2029: '07-23', 2030: '07-12' } }, { approx: true, review: true }),
  D('ug-tarehe-sita', 'Tarehe Sita', 'uganda', 'awareness', 'flag', 'none', 30, 'Tarehe Sita (6 February), remembered by many Ugandans.', 'Today is Tarehe Sita (6 February).', { m: 2, d: 6 }, { review: true }),
  D('ug-teachers', "World Teachers' Day", 'world', 'celebrate', 'spark', 'stars', 40, "World Teachers' Day (5 October). Thank a teacher today.", "Happy World Teachers' Day! Thank a teacher.", { m: 10, d: 5 }, { review: true }),
  D('girl-child', 'International Day of the Girl', 'world', 'celebrate', 'spark', 'stars', 35, 'International Day of the Girl (11 October).', 'It is the International Day of the Girl.', { m: 10, d: 11 }, { review: true }),
  D('un-day', 'United Nations Day', 'world', 'awareness', 'compass', 'none', 25, 'United Nations Day (24 October).', 'It is United Nations Day.', { m: 10, d: 24 }, { review: true }),
  D('world-literacy', 'International Literacy Day', 'world', 'awareness', 'spark', 'none', 25, 'International Literacy Day (8 September).', 'It is International Literacy Day.', { m: 9, d: 8 }, { review: true }),
  D('world-tourism', 'World Tourism Day', 'world', 'awareness', 'compass', 'none', 30, 'World Tourism Day (27 September). Uganda, the Pearl of Africa.', 'It is World Tourism Day. Uganda is the Pearl of Africa.', { m: 9, d: 27 }, { review: true }),
  D('world-population', 'World Population Day', 'world', 'awareness', 'compass', 'none', 20, 'World Population Day (11 July).', 'It is World Population Day.', { m: 7, d: 11 }, { review: true }),
  D('friendship', 'Friendship Day', 'world', 'celebrate', 'heart', 'hearts', 25, 'Friendship Day (30 July). Message a friend.', 'Happy Friendship Day! Message a friend.', { m: 7, d: 30 }, { review: true }),
  D('humanitarian', 'World Humanitarian Day', 'world', 'awareness', 'heart', 'none', 25, 'World Humanitarian Day (19 August).', 'It is World Humanitarian Day.', { m: 8, d: 19 }, { review: true }),
  D('disability-day', 'Day of Persons with Disabilities', 'world', 'awareness', 'heart', 'none', 30, 'International Day of Persons with Disabilities (3 December).', 'It is the International Day of Persons with Disabilities.', { m: 12, d: 3 }, { review: true }),
  D('volunteer-day', 'International Volunteer Day', 'world', 'awareness', 'heart', 'none', 20, 'International Volunteer Day (5 December).', 'It is International Volunteer Day.', { m: 12, d: 5 }, { review: true }),
  D('press-freedom', 'World Press Freedom Day', 'world', 'awareness', 'compass', 'none', 25, 'World Press Freedom Day (3 May).', 'It is World Press Freedom Day.', { m: 5, d: 3 }, { review: true }),
  D('book-day', 'World Book Day', 'world', 'celebrate', 'spark', 'none', 25, 'World Book Day (23 April). Read something good.', 'Happy World Book Day! Read something good.', { m: 4, d: 23 }, { review: true }),
  D('radio-day', 'World Radio Day', 'world', 'awareness', 'wifi', 'none', 20, 'World Radio Day (13 February).', 'It is World Radio Day.', { m: 2, d: 13 }, { review: true }),
  D('st-patrick', "St Patrick's Day", 'seasonal', 'celebrate', 'spark', 'confetti', 30, "Happy St Patrick's Day.", "Happy St Patrick's Day!", { m: 3, d: 17 }, { review: true }),
  D('april-fools', "April Fools' Day", 'seasonal', 'celebrate', 'spark', 'none', 25, "April Fools' Day. Trust nothing on the internet today, including this banner.", "Happy April Fools' Day! Nothing I say today is a joke. Probably.", { m: 4, d: 1 }, { review: true }),
  D('kwanzaa', 'Kwanzaa', 'seasonal', 'celebrate', 'star', 'none', 35, 'Happy Kwanzaa (26 December to 1 January).', 'Happy Kwanzaa!', { m: 12, d: 26, span: 7 }, { review: true }),
  // ---- Tech days (useful for a repair and design shop) ----
  D('privacy-day', 'Data Privacy Day', 'tech', 'awareness', 'wifi', 'none', 30, 'Data Privacy Day (28 January). Update your passwords and phone.', 'It is Data Privacy Day. A good day to update your passwords and your phone.', { m: 1, d: 28 }),
  D('safer-internet', 'Safer Internet Day', 'tech', 'awareness', 'wifi', 'none', 30, 'Safer Internet Day. Think before you click.', 'It is Safer Internet Day. Think before you click.', { nth: { m: 2, dow: 2, n: 2 } }),
  D('backup-day', 'World Backup Day', 'tech', 'awareness', 'cpu', 'none', 35, 'World Backup Day (31 March). Back up your phone today.', 'It is World Backup Day! Back up your phone and laptop today. I can help you plan it.', { m: 3, d: 31 }),
  D('password-day', 'World Password Day', 'tech', 'awareness', 'code', 'none', 30, 'World Password Day. Change that one you reuse everywhere.', 'It is World Password Day. Change the one you reuse everywhere.', { nth: { m: 5, dow: 4, n: 1 } }),
  D('telecom-day', 'World Telecommunication Day', 'tech', 'awareness', 'wifi', 'none', 20, 'World Telecommunication and Information Society Day (17 May).', 'It is World Telecommunication Day.', { m: 5, d: 17 }, { review: true }),
  D('ewaste-day', 'International E-Waste Day', 'tech', 'awareness', 'cpu', 'leaves', 40, 'International E-Waste Day (14 October). Repair it, do not bin it.', 'It is International E-Waste Day. Repairing a device keeps it out of the bin.', { m: 10, d: 14 }),
  D('repair-day', 'Right to Repair Day', 'tech', 'awareness', 'wrench', 'gears', 40, 'Right to Repair Day. Your device, your right to fix it.', 'It is Right to Repair Day. Your device, your right to fix it.', { nth: { m: 10, dow: 6, n: 3 } }),
  D('ada-day', 'Ada Lovelace Day', 'tech', 'celebrate', 'code', 'none', 25, 'Ada Lovelace Day. Celebrating women in tech.', 'It is Ada Lovelace Day, celebrating women in science and tech.', { nth: { m: 10, dow: 2, n: 2 } }, { review: true }),
  D('towel-day', 'Towel Day', 'tech', 'celebrate', 'spark', 'none', 15, 'Towel Day (25 May). Do not panic.', 'Happy Towel Day! Do not panic.', { m: 5, d: 25 }, { review: true }),
  // ---- United States ----
  D('us-mlk', 'Martin Luther King Jr. Day', 'us', 'solemn', 'heart', 'none', 60, 'Martin Luther King Jr. Day (US). A day on, not a day off.', 'It is Martin Luther King Jr. Day in the US.', { nth: { m: 1, dow: 1, n: 3 } }),
  D('us-presidents', "Presidents' Day", 'us', 'awareness', 'flag', 'none', 40, "Presidents' Day (US public holiday). US orders may ship a day later.", "It is Presidents' Day in the US.", { nth: { m: 2, dow: 1, n: 3 } }),
  D('us-memorial', 'Memorial Day', 'us', 'solemn', 'flag', 'none', 60, 'Memorial Day (US). Remembering those who died in service.', 'It is Memorial Day in the US, a day of remembrance.', { nth: { m: 5, dow: 1, n: -1 } }),
  D('us-juneteenth', 'Juneteenth', 'us', 'celebrate', 'star', 'none', 55, 'Juneteenth (19 June, US). Celebrating freedom and emancipation.', 'Happy Juneteenth!', { m: 6, d: 19 }),
  D('us-july4', 'Fourth of July', 'us', 'celebrate', 'flag', 'fireworks', 80, 'Happy Fourth of July to our US friends.', 'Happy Fourth of July to our friends in the US!', { m: 7, d: 4 }),
  D('us-labor', 'Labor Day (US)', 'us', 'celebrate', 'wrench', 'gears', 55, 'Labor Day (US). Rest well, workers.', 'Happy Labor Day to our US friends!', { nth: { m: 9, dow: 1, n: 1 } }),
  D('us-veterans', 'Veterans Day', 'us', 'solemn', 'flag', 'none', 55, 'Veterans Day (11 November, US). Thank you to those who served.', 'It is Veterans Day in the US. Thank you to those who served.', { m: 11, d: 11 }),
  D('us-thanksgiving', 'Thanksgiving', 'us', 'celebrate', 'gift', 'leaves', 80, 'Happy Thanksgiving to our US friends.', 'Happy Thanksgiving to our friends in the US!', { nth: { m: 11, dow: 4, n: 4 } }),
  D('us-blackfriday', 'Black Friday', 'us', 'celebrate', 'gift', 'none', 50, 'Black Friday. Fix the old one before you buy a new one.', 'It is Black Friday. Before buying a new phone, ask me if the old one can be fixed.', { nth: { m: 11, dow: 4, n: 4, plus: 1 } }, { review: true }),
  D('us-cybermonday', 'Cyber Monday', 'us', 'celebrate', 'cpu', 'none', 40, 'Cyber Monday.', 'It is Cyber Monday.', { nth: { m: 11, dow: 4, n: 4, plus: 4 } }, { review: true }),
  D('us-givingtuesday', 'Giving Tuesday', 'us', 'awareness', 'heart', 'none', 35, 'Giving Tuesday. Give something, big or small.', 'It is Giving Tuesday.', { nth: { m: 11, dow: 4, n: 4, plus: 5 } }, { review: true }),
  D('us-superbowl', 'Super Bowl Sunday', 'us', 'celebrate', 'star', 'none', 30, 'Super Bowl Sunday (US).', 'It is Super Bowl Sunday in the US.', { nth: { m: 2, dow: 0, n: 2 } }, { review: true, approx: true }),
  D('us-groundhog', 'Groundhog Day', 'us', 'celebrate', 'spark', 'none', 15, 'Groundhog Day (2 February).', 'It is Groundhog Day.', { m: 2, d: 2 }, { review: true }),
  D('us-cinco', 'Cinco de Mayo', 'us', 'celebrate', 'spark', 'confetti', 25, 'Cinco de Mayo (5 May).', 'Happy Cinco de Mayo!', { m: 5, d: 5 }, { review: true }),
  D('us-flag', 'Flag Day (US)', 'us', 'awareness', 'flag', 'none', 20, 'Flag Day (14 June, US).', 'It is Flag Day in the US.', { m: 6, d: 14 }, { review: true }),
  D('us-patriot', 'Patriot Day', 'us', 'solemn', 'bell', 'none', 50, 'Patriot Day (11 September). Remembering 9/11.', 'Today the US remembers September 11.', { m: 9, d: 11 }, { review: true }),
  D('us-pearl', 'Pearl Harbor Remembrance Day', 'us', 'solemn', 'bell', 'none', 35, 'Pearl Harbor Remembrance Day (7 December).', 'Today the US remembers Pearl Harbor.', { m: 12, d: 7 }, { review: true }),
  D('us-taxday', 'Tax Day (US)', 'us', 'awareness', 'bell', 'none', 20, 'Tax Day (15 April, US).', 'It is Tax Day in the US.', { m: 4, d: 15 }, { review: true }),
  // ---- Tech & fun ----------------------------------------------------------
  D('pi-day', 'Pi Day', 'tech', 'celebrate', 'cpu', 'pi', 30, 'Happy Pi Day (3.14159...). Slice responsibly.', 'Happy Pi Day! 3.14159265358979... I could go on, but you would stop reading.', { m: 3, d: 14 }),
  D('may-4', 'Star Wars Day', 'tech', 'celebrate', 'spark', 'warp', 30, 'May the 4th be with you.', 'May the 4th be with you!', { m: 5, d: 4 }),
  D('programmer', "Programmers' Day", 'tech', 'celebrate', 'code', 'matrix', 55, "Happy Programmers' Day. The 256th day of the year.", "Happy Programmers' Day! It is the 256th day of the year, because 2⁸ was always going to be special.", { programmer: true }),
  D('internet-day', 'Internet Day', 'tech', 'celebrate', 'wifi', 'none', 30, 'Internet Day (29 October). Thank you for reading this over a cable somewhere.', 'It is Internet Day! Thanks for being on it with us.', { m: 10, d: 29 }),
];

const pad = (n: number) => String(n).padStart(2, '0');
const key = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;
const utc = (y: number, m: number, d: number) => Date.UTC(y, m - 1, d);

/** Western Easter Sunday (Meeus/Jones/Butcher). */
export function easterDate(y: number): { m: number; d: number } {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return { m: month, d: day };
}


/** First day of Gregorian year y whose Hijri (Umm al-Qura) date is month hm, day hd, as UTC ms; null if this browser has no such calendar.
 *  Keeps Ramadan, the Eids, Islamic New Year and Maulid appearing after the hand-checked table runs out (the real day can differ by one). */
const hijriMemo = new Map<string, number[]>();
/** Every day of Gregorian year y with that Hijri month/day (a Hijri year is about 354 days, so some dates happen twice in one Gregorian year). */
export function hijriAll(y: number, hm: number, hd: number): number[] {
  const k = `${y}-${hm}-${hd}`; const hit = hijriMemo.get(k); if (hit) return hit;
  const found: number[] = [];
  try {
    const f = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC' });
    for (let t = utc(y, 1, 1), end = utc(y, 12, 31); t <= end; t += 864e5) {
      const parts = f.formatToParts(new Date(t)); const get = (ty: string) => Number(parts.find((p) => p.type === ty)?.value);
      if (get('month') === hm && get('day') === hd) found.push(t);
    }
  } catch { /* this browser has no Hijri calendar: the table alone is used */ }
  hijriMemo.set(k, found); return found;
}
export const hijriInYear = (y: number, hm: number, hd: number): number | null => hijriAll(y, hm, hd)[0] ?? null;

/** Start (UTC ms) of this rule's window in year y, or null when it has none (e.g. moon table has no row for that year). */
function startOf(r: Rule, y: number): number | null {
  if (r.easter !== undefined) { const e = easterDate(y); return utc(y, e.m, e.d) + r.easter * 864e5; }
  if (r.table) { const s = r.table[y]; if (!s) return r.hijri ? hijriInYear(y, r.hijri[0], r.hijri[1]) : null; const [m, d] = s.split('-').map(Number); return utc(y, m, d); }
  if (r.nth) {
    const { m, dow, n, plus = 0 } = r.nth;
    let day: number;
    if (n > 0) { const first = new Date(utc(y, m, 1)).getUTCDay(); day = 1 + ((dow - first + 7) % 7) + (n - 1) * 7; }
    else { const ld = new Date(utc(y, m + 1, 0)).getUTCDate(); const lastDow = new Date(utc(y, m, ld)).getUTCDay(); day = ld - ((lastDow - dow + 7) % 7); }
    return utc(y, m, day) + plus * 864e5;
  }
  if (r.programmer) return utc(y, 1, 1) + 255 * 864e5; // day 256 of the year (13 Sep, or 12 Sep in a leap year)
  if (r.m && r.d) return utc(y, r.m, r.d) - (r.lead || 0) * 864e5;
  return null;
}

/** Every window start of this rule in year y: normally one, but a moon-based date can fall twice in one Gregorian year (Ramadan 2030 begins on 5 Jan and again on 25 Dec). */
function startsOf(r: Rule, y: number): number[] {
  const base = startOf(r, y);
  if (!r.hijri) return base === null ? [] : [base];
  const all = hijriAll(y, r.hijri[0], r.hijri[1]);
  if (base === null) return all;
  return [base, ...all.filter((t) => Math.abs(t - base) > 200 * 864e5)];
}

export interface Occurrence extends WorldEvent { start: string; end: string }
const strip = ({ rule: _r, ...e }: Def, now: Date = new Date()): WorldEvent => ({ ...e, ribbon: fillYearTokens(e.ribbon, now), say: fillYearTokens(e.say, now) });

/** Events whose window covers `now` (local calendar date of the visitor). Sorted most important first. */
export function activeEvents(now: Date = new Date(), off: string[] = [], approved: string[] = []): WorldEvent[] {
  const today = utc(now.getFullYear(), now.getMonth() + 1, now.getDate());
  const out: Def[] = [];
  for (const e of EVENTS) {
    if (off.includes(e.id) || (e.review && !approved.includes(e.id))) continue;
    const span = (e.rule.span || 1) + (e.rule.lead || 0);
    const hit = [now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1].some((y) => startsOf(e.rule, y).some((s) => today >= s && today < s + span * 864e5));
    if (hit) out.push(e);
  }
  return out.sort((a, b) => b.weight - a.weight).map((e) => strip(e, now));
}

/** The next occurrences after today (for the admin "coming up" list). */
export function upcomingEvents(now: Date = new Date(), count = 8, off: string[] = [], approved: string[] = []): Occurrence[] {
  const today = utc(now.getFullYear(), now.getMonth() + 1, now.getDate());
  const list: Occurrence[] = [];
  for (const e of EVENTS) {
    if (off.includes(e.id) || (e.review && !approved.includes(e.id))) continue;
    const span = (e.rule.span || 1) + (e.rule.lead || 0);
    const next = [now.getFullYear(), now.getFullYear() + 1].flatMap((y) => startsOf(e.rule, y)).filter((s) => s >= today).sort((a, b) => a - b)[0];
    if (next === undefined) continue;
    const sd = new Date(next), ed = new Date(next + (span - 1) * 864e5);
    list.push({ ...strip(e, now), start: key(sd.getUTCFullYear(), sd.getUTCMonth() + 1, sd.getUTCDate()), end: key(ed.getUTCFullYear(), ed.getUTCMonth() + 1, ed.getUTCDate()) });
  }
  return list.sort((a, b) => (a.start < b.start ? -1 : 1)).slice(0, count);
}

export const eventById = (id: string, now: Date = new Date()): WorldEvent | undefined => { const e = EVENTS.find((x) => x.id === id); return e ? strip(e, now) : undefined; };

/** Events whose dates come from a typed table only (no formula can work them out), with the last year the table covers.
 *  Hijri events are not listed: they are calculated for any year. */
export function tableOnlyEvents(): { id: string; name: string; last: number }[] {
  return EVENTS.filter((e) => e.rule.table && !e.rule.hijri).map((e) => ({ id: e.id, name: e.name, last: Math.max(...Object.keys(e.rule.table!).map(Number)) }));
}
/** Table-only events that have already run out, or will within the next `ahead` years. Empty until it is worth the owner's attention. */
export function tableWarnings(now: Date = new Date(), ahead = 1): { id: string; name: string; last: number; over: boolean }[] {
  const y = now.getFullYear();
  return tableOnlyEvents().filter((t) => t.last <= y + ahead).map((t) => ({ ...t, over: t.last < y }));
}
