export type Religion =
  | 'Islam'
  | 'Hinduism'
  | 'Christianity'
  | 'Sikhism'
  | 'Buddhism'
  | 'Atheist';

export const RELIGIONS: Religion[] = [
  'Islam',
  'Hinduism',
  'Christianity',
  'Sikhism',
  'Buddhism',
  'Atheist',
];

export interface UserProfile {
  id: string;
  username: string;
  religion: Religion;
  city: string;
  country: string;
  createdAt: string;
  online?: boolean;
}

export interface FriendRequest {
  id: string;
  fromUserId: string;
  toUserId: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  fromUserId: string;
  toUserId: string;
  text: string;
  createdAt: string;
}

export type PrayerName = 'Fajr' | 'Dhuhr' | 'Asr' | 'Maghrib' | 'Isha';

export interface PrayerScheduleItem {
  name: PrayerName;
  time: string; // HH:mm (24h)
  durationMinutes: number;
  rakats: number;
}

export interface PrayerTimesResponse {
  city: string;
  country: string;
  source: string;
  date: string;
  hijriDate?: string;
  methodName: string;
  prayers: PrayerScheduleItem[];
}

export interface ReligionCounts {
  Islam: number;
  Hinduism: number;
  Christianity: number;
  Sikhism: number;
  Buddhism: number;
  Atheist: number;
}
