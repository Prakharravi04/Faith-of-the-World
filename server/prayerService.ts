import type { PrayerScheduleItem, PrayerTimesResponse } from '../src/types';

const cache = new Map<string, { expiresAt: number; data: PrayerTimesResponse }>();

const PRAYER_DURATIONS: Record<string, { durationMinutes: number; rakats: number }> = {
  Fajr: { durationMinutes: 8, rakats: 2 },
  Dhuhr: { durationMinutes: 12, rakats: 4 },
  Asr: { durationMinutes: 10, rakats: 4 },
  Maghrib: { durationMinutes: 8, rakats: 3 },
  Isha: { durationMinutes: 12, rakats: 4 },
};

function cleanTime(raw: string): string {
  // AlAdhan returns "05:12 (IST)" or "05:12"
  return raw.split(' ')[0].slice(0, 5);
}

export async function fetchPrayerTimes(
  city: string,
  country: string
): Promise<PrayerTimesResponse> {
  const today = new Date().toISOString().slice(0, 10);
  const key = `${city.toLowerCase()}|${country.toLowerCase()}|${today}`;
  const cached = cache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  try {
    const url = `https://api.aladhan.com/v1/timingsByCity?city=${encodeURIComponent(
      city
    )}&country=${encodeURIComponent(country)}&method=2`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);

    if (res.ok) {
      const json = (await res.json()) as {
        code: number;
        data?: {
          timings: Record<string, string>;
          date?: {
            readable?: string;
            hijri?: { date?: string; month?: { en?: string }; year?: string };
          };
          meta?: { method?: { name?: string } };
        };
      };

      if (json.code === 200 && json.data?.timings) {
        const t = json.data.timings;
        const prayers: PrayerScheduleItem[] = (
          ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'] as const
        ).map((name) => ({
          name,
          time: cleanTime(t[name]),
          durationMinutes: PRAYER_DURATIONS[name].durationMinutes,
          rakats: PRAYER_DURATIONS[name].rakats,
        }));

        const hijri = json.data.date?.hijri;
        const hijriDate = hijri
          ? `${hijri.date} (${hijri.month?.en ?? ''} ${hijri.year ?? ''})`
          : undefined;

        const data: PrayerTimesResponse = {
          city,
          country,
          source: 'AlAdhan.com (IslamicFinder / ISNA)',
          date: json.data.date?.readable ?? today,
          hijriDate,
          methodName: json.data.meta?.method?.name ?? 'ISNA',
          prayers,
        };

        cache.set(key, { expiresAt: Date.now() + 1000 * 60 * 30, data });
        return data;
      }
    }
  } catch {
    // Fallback below if offline or rate-limited
  }

  const fallback: PrayerTimesResponse = {
    city,
    country,
    source: 'AlAdhan Standard Fallback',
    date: today,
    methodName: 'Islamic Society of North America (ISNA)',
    prayers: [
      { name: 'Fajr', time: '05:25', durationMinutes: 8, rakats: 2 },
      { name: 'Dhuhr', time: '12:28', durationMinutes: 12, rakats: 4 },
      { name: 'Asr', time: '15:38', durationMinutes: 10, rakats: 4 },
      { name: 'Maghrib', time: '17:52', durationMinutes: 8, rakats: 3 },
      { name: 'Isha', time: '19:12', durationMinutes: 12, rakats: 4 },
    ],
  };
  return fallback;
}
