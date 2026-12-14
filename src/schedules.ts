import type { Religion } from './types';

export interface FaithScheduleItem {
  name: string;
  time: string; // HH:mm (24h)
  durationMinutes: number;
  ritual: string;
}

export const FAITH_SCHEDULES: Record<Exclude<Religion, 'Islam' | 'Atheist'>, FaithScheduleItem[]> = {
  Hinduism: [
    { name: 'Mangala Aarti', time: '05:30', durationMinutes: 10, ritual: 'Dawn Awakening & Aarti' },
    { name: 'Shringar Aarti', time: '07:30', durationMinutes: 10, ritual: 'Morning Puja & Darshan' },
    { name: 'Rajbhog Aarti', time: '12:00', durationMinutes: 12, ritual: 'Midday Offering & Aarti' },
    { name: 'Sandhya Aarti', time: '18:30', durationMinutes: 12, ritual: 'Evening Lamp Aarti & Bhajan' },
    { name: 'Shayan Aarti', time: '21:00', durationMinutes: 10, ritual: 'Night Prayer & Aarti' },
  ],
  Christianity: [
    { name: 'Morning Prayer', time: '07:00', durationMinutes: 10, ritual: 'Lauds & Scripture' },
    { name: 'Midday Prayer', time: '12:00', durationMinutes: 10, ritual: 'Noonday Devotion' },
    { name: 'Vespers', time: '18:00', durationMinutes: 12, ritual: 'Evening Prayer & Hymns' },
  ],
  Sikhism: [
    { name: 'Amrit Vela', time: '05:30', durationMinutes: 12, ritual: 'Japji Sahib & Nitnem' },
    { name: 'Rehras Sahib', time: '18:00', durationMinutes: 12, ritual: 'Evening Path & Ardas' },
    { name: 'Kirtan Sohila', time: '21:30', durationMinutes: 10, ritual: 'Night Prayer & Ardas' },
  ],
  Buddhism: [
    { name: 'Morning Chanting', time: '06:00', durationMinutes: 12, ritual: 'Refuge & Metta Sutta' },
    { name: 'Midday Mindfulness', time: '12:00', durationMinutes: 10, ritual: 'Vipassana Sitting' },
    { name: 'Evening Meditation', time: '19:00', durationMinutes: 12, ritual: 'Dharma Reflection' },
  ],
};
