import type {
  ChatMessage,
  FriendRequest,
  PrayerTimesResponse,
  Religion,
  ReligionCounts,
  UserProfile,
} from '../types';

const STORAGE_USERS = 'fotw_real_users_v2';
const STORAGE_FRIENDS = 'fotw_real_friends_v2';
const STORAGE_MSGS = 'fotw_real_msgs_v2';

const SEED_USERS: UserProfile[] = [];

function getLocalUsers(): UserProfile[] {
  const raw = localStorage.getItem(STORAGE_USERS);
  if (!raw) {
    localStorage.setItem(STORAGE_USERS, JSON.stringify(SEED_USERS));
    return SEED_USERS;
  }
  return JSON.parse(raw) as UserProfile[];
}

function saveLocalUsers(users: UserProfile[]) {
  localStorage.setItem(STORAGE_USERS, JSON.stringify(users));
}

function computeCounts(users: UserProfile[]): ReligionCounts {
  const counts: ReligionCounts = { Islam: 0, Hinduism: 0, Christianity: 0, Sikhism: 0, Buddhism: 0, Atheist: 0 };
  for (const u of users) counts[u.religion] = (counts[u.religion] || 0) + 1;
  return counts;
}

async function tryApi<T>(url: string, init?: RequestInit): Promise<T | null> {
  try {
    const res = await fetch(url, init);
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) return null;
    const data = await res.json();
    return data as T;
  } catch {
    return null;
  }
}

export async function apiGetWorldState(): Promise<{ users: UserProfile[]; religionCounts: ReligionCounts }> {
  const remote = await tryApi<{ users: UserProfile[]; religionCounts: ReligionCounts }>('/api/world/state');
  if (remote && Array.isArray(remote.users)) return remote;
  const users = getLocalUsers();
  return { users, religionCounts: computeCounts(users) };
}

export async function apiAuthGoogle(
  displayName: string,
  email: string,
  religion: Religion,
  city: string,
  country: string
): Promise<{ user?: UserProfile; error?: string }> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes('@')) {
    return { error: 'Please enter a valid Gmail address.' };
  }
  const remote = await tryApi<{ user?: UserProfile; error?: string }>('/api/auth/google', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ displayName, email: cleanEmail, religion, city, country }),
  });
  if (remote) return remote;

  const users = getLocalUsers();
  const existing = users.find((u) => u.email?.toLowerCase() === cleanEmail);
  if (existing) {
    // 1 character per Gmail: return existing character
    return { user: existing };
  }
  if (users.some((u) => u.username.toLowerCase() === displayName.trim().toLowerCase())) {
    return { error: 'Username is already taken. Please choose another.' };
  }
  const newUser: UserProfile = {
    id: crypto.randomUUID ? crypto.randomUUID() : `u-${Date.now()}`,
    username: displayName.trim(),
    email: cleanEmail,
    religion,
    city: city || 'Delhi',
    country: country || 'India',
    createdAt: new Date().toISOString(),
  };
  users.push(newUser);
  saveLocalUsers(users);
  return { user: newUser };
}

export async function apiAuthRegister(
  username: string,
  password: string,
  religion: Religion,
  city: string,
  country: string,
  email?: string
): Promise<{ user?: UserProfile; error?: string }> {
  const remote = await tryApi<{ user?: UserProfile; error?: string }>('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password, religion, city, country, email }),
  });
  if (remote) return remote;

  const users = getLocalUsers() as Array<UserProfile & { email?: string; password?: string }>;
  const cleanEmail = email?.trim().toLowerCase();
  if (cleanEmail && users.some((u) => u.email?.toLowerCase() === cleanEmail)) {
    return { error: 'An account with this email already exists. Only 1 character per email is allowed.' };
  }
  if (users.some((u) => u.username.toLowerCase() === username.trim().toLowerCase())) {
    return { error: 'Username already exists.' };
  }
  const newUser: UserProfile & { email?: string; password?: string } = {
    id: crypto.randomUUID ? crypto.randomUUID() : `u-${Date.now()}`,
    username: username.trim(),
    religion,
    city: city || 'Delhi',
    country: country || 'India',
    createdAt: new Date().toISOString(),
    email,
    password,
  };
  users.push(newUser);
  saveLocalUsers(users);
  return { user: newUser };
}

export async function apiAuthLogin(
  identifier: string,
  password: string
): Promise<{ user?: UserProfile; error?: string }> {
  const remote = await tryApi<{ user?: UserProfile; error?: string }>('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: identifier, password }),
  });
  if (remote) return remote;

  const users = getLocalUsers() as Array<UserProfile & { email?: string; password?: string }>;
  const q = identifier.trim().toLowerCase();
  const found = users.find(
    (u) => u.username.toLowerCase() === q || (u.email && u.email.toLowerCase() === q)
  );
  if (!found) return { error: 'Account not found.' };
  if (found.password && found.password !== password) {
    return { error: 'Incorrect password.' };
  }
  return { user: found };
}

export async function apiGetPrayerTimes(city: string, country: string): Promise<PrayerTimesResponse> {
  const remote = await tryApi<PrayerTimesResponse>(
    `/api/prayer-times?city=${encodeURIComponent(city)}&country=${encodeURIComponent(country)}`
  );
  if (remote && Array.isArray(remote.prayers)) return remote;

  try {
    const res = await fetch(
      `https://api.aladhan.com/v1/timingsByCity?city=${encodeURIComponent(city)}&country=${encodeURIComponent(country)}&method=2`
    );
    if (res.ok) {
      const json = await res.json();
      const t = json.data?.timings;
      if (t) {
        return {
          city,
          country,
          source: 'AlAdhan.com',
          date: json.data?.date?.readable || new Date().toISOString().slice(0, 10),
          methodName: 'ISNA',
          prayers: [
            { name: 'Fajr', time: String(t.Fajr).slice(0, 5), durationMinutes: 8, rakats: 2 },
            { name: 'Dhuhr', time: String(t.Dhuhr).slice(0, 5), durationMinutes: 12, rakats: 4 },
            { name: 'Asr', time: String(t.Asr).slice(0, 5), durationMinutes: 10, rakats: 4 },
            { name: 'Maghrib', time: String(t.Maghrib).slice(0, 5), durationMinutes: 8, rakats: 3 },
            { name: 'Isha', time: String(t.Isha).slice(0, 5), durationMinutes: 12, rakats: 4 },
          ],
        };
      }
    }
  } catch {
    // fallback
  }

  return {
    city,
    country,
    source: 'AlAdhan Standard',
    date: new Date().toISOString().slice(0, 10),
    methodName: 'ISNA',
    prayers: [
      { name: 'Fajr', time: '05:25', durationMinutes: 8, rakats: 2 },
      { name: 'Dhuhr', time: '12:28', durationMinutes: 12, rakats: 4 },
      { name: 'Asr', time: '15:38', durationMinutes: 10, rakats: 4 },
      { name: 'Maghrib', time: '17:52', durationMinutes: 8, rakats: 3 },
      { name: 'Isha', time: '19:12', durationMinutes: 12, rakats: 4 },
    ],
  };
}

export async function apiGetScripturePage(religion: Religion, page: number) {
  const remote = await tryApi<Record<string, unknown>>(
    `/api/scripture/page?religion=${encodeURIComponent(religion)}&page=${page}`
  );
  if (remote && remote.bookTitle) return remote;

  if (religion === 'Islam') {
    const res = await fetch(`https://api.alquran.cloud/v1/page/${page}/editions/quran-uthmani,en.sahih,hi.hindi,ur.jalandhry`);
    if (res.ok) {
      const json = await res.json();
      const [ar, en, hi, ur] = json.data;
      return {
        religion,
        bookTitle: 'The Holy Quran',
        pageNumber: page,
        totalPages: 604,
        chapterTitle: `Mushaf Page ${page} — ${ar.ayahs[0]?.surah?.englishName || 'Al-Quran'}`,
        verses: ar.ayahs.map((a: { surah: { englishName: string }; numberInSurah: number; text: string }, idx: number) => ({
          ref: `${a.surah.englishName} ${a.numberInSurah}`,
          original: a.text,
          translation: en.ayahs[idx]?.text || '',
          hindi: hi.ayahs[idx]?.text || '',
          urdu: ur.ayahs[idx]?.text || '',
        })),
        explanations: {
          en: `Complete Mushaf Page ${page} of the Holy Quran.`,
          hi: `पवित्र क़ुरआन का पूर्ण पृष्ठ ${page}।`,
          ur: `قرآنِ مجید کا مکمل صفحہ ${page}۔`,
        },
        source: 'AlQuran.cloud',
      };
    }
  }

  if (religion === 'Hinduism') {
    const start = (page - 1) * 5 + 1;
    const verses = await Promise.all(
      [0, 1, 2, 3, 4].map(async (offset) => {
        const v = start + offset;
        const r = await fetch(`https://vedicscriptures.github.io/slok/1/${v}`);
        if (!r.ok) return null;
        const j = await r.json();
        return {
          ref: `Bhagavad Gita 1.${v}`,
          original: j.slok,
          transliteration: j.transliteration,
          translation: j.siva?.et || '',
          hindi: j.tej?.ht || '',
        };
      })
    );
    const valid = verses.filter(Boolean);
    if (valid.length > 0) {
      return {
        religion,
        bookTitle: 'Shrimad Bhagavad Gita',
        pageNumber: page,
        totalPages: 140,
        chapterTitle: `Page ${page} — Chapter 1, Shlokas ${start}–${start + valid.length - 1}`,
        verses: valid,
        explanations: {
          en: 'Full page of Shrimad Bhagavad Gita illuminating Dharma and spiritual clarity.',
          hi: 'श्रीमद्भगवद्गीता का यह पूर्ण पृष्ठ धर्म और कर्तव्य का मार्ग दिखाता है।',
          ur: 'شریمد بھگود گیتا کا یہ مکمل صفحہ فرض اور سچائی کی تعلیم دیتا ہے۔',
        },
        source: 'VedicScriptures API',
      };
    }
  }

  return {
    religion,
    bookTitle: religion === 'Christianity' ? 'The Holy Bible' : `${religion} Sacred Text`,
    pageNumber: page,
    totalPages: 365,
    chapterTitle: `Page ${page}`,
    verses: [
      {
        ref: 'Page 1',
        translation: 'In the beginning God created the heaven and the earth. And God said, Let there be light: and there was light.',
      },
    ],
    explanations: {
      en: 'Page 1 introduces the foundational teachings of faith, compassion, and purpose.',
      hi: 'पृष्ठ 1 आस्था, करुणा और सत्य के मूल सिद्धांतों का परिचय देता है।',
      ur: 'صفحہ 1 ایمان، ہمدردی اور سچائی کے بنیادی اصولوں کا تعارف کراتا ہے۔',
    },
    source: 'Sacred Text Reader',
  };
}

export async function apiGetFriends(userId: string): Promise<FriendRequest[]> {
  const remote = await tryApi<{ requests: FriendRequest[] }>(`/api/friends/${userId}`);
  if (remote && Array.isArray(remote.requests)) return remote.requests;
  const all = JSON.parse(localStorage.getItem(STORAGE_FRIENDS) || '[]') as FriendRequest[];
  return all.filter((f) => f.fromUserId === userId || f.toUserId === userId);
}

export async function apiSendFriendRequest(fromUserId: string, toUserId: string): Promise<FriendRequest | null> {
  const remote = await tryApi<{ request: FriendRequest }>('/api/friends/request', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fromUserId, toUserId }),
  });
  if (remote?.request) return remote.request;

  const all = JSON.parse(localStorage.getItem(STORAGE_FRIENDS) || '[]') as FriendRequest[];
  const req: FriendRequest = {
    id: `fr-${Date.now()}`,
    fromUserId,
    toUserId,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };
  all.push(req);
  localStorage.setItem(STORAGE_FRIENDS, JSON.stringify(all));
  return req;
}

export async function apiRespondFriendRequest(
  requestId: string,
  status: 'accepted' | 'declined'
): Promise<FriendRequest | null> {
  const remote = await tryApi<{ request: FriendRequest }>('/api/friends/respond', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ requestId, status }),
  });
  if (remote?.request) return remote.request;

  const all = JSON.parse(localStorage.getItem(STORAGE_FRIENDS) || '[]') as FriendRequest[];
  const idx = all.findIndex((f) => f.id === requestId);
  if (idx >= 0) {
    all[idx].status = status;
    localStorage.setItem(STORAGE_FRIENDS, JSON.stringify(all));
    return all[idx];
  }
  return null;
}

export async function apiGetMessages(userA: string, userB: string): Promise<ChatMessage[]> {
  const remote = await tryApi<{ messages: ChatMessage[] }>(`/api/messages/${userA}/${userB}`);
  if (remote && Array.isArray(remote.messages)) return remote.messages;
  const all = JSON.parse(localStorage.getItem(STORAGE_MSGS) || '[]') as ChatMessage[];
  return all.filter(
    (m) => (m.fromUserId === userA && m.toUserId === userB) || (m.fromUserId === userB && m.toUserId === userA)
  );
}

export async function apiSendMessage(
  fromUserId: string,
  toUserId: string,
  text: string,
  imageData?: string,
  audioData?: string
): Promise<ChatMessage> {
  const remote = await tryApi<{ message: ChatMessage }>('/api/messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fromUserId, toUserId, text, imageData, audioData }),
  });
  if (remote?.message) return remote.message;

  const all = JSON.parse(localStorage.getItem(STORAGE_MSGS) || '[]') as ChatMessage[];
  const msg: ChatMessage = {
    id: `m-${Date.now()}`,
    fromUserId,
    toUserId,
    text,
    imageData,
    audioData,
    createdAt: new Date().toISOString(),
  };
  all.push(msg);
  localStorage.setItem(STORAGE_MSGS, JSON.stringify(all));
  return msg;
}
