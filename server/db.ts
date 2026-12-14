import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import type { ChatMessage, FriendRequest, Religion, ReligionCounts, UserProfile } from '../src/types';

export interface StoredUser extends UserProfile {
  passwordHash: string;
}

interface DbSchema {
  users: StoredUser[];
  friendRequests: FriendRequest[];
  messages: ChatMessage[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'db.json');

function hashPassword(password: string): string {
  return crypto.createHash('sha256').update(password).digest('hex');
}

const SEED_USERS: StoredUser[] = [
  {
    id: 'seed-zayd',
    username: 'Zayd',
    religion: 'Islam',
    city: 'Mecca',
    country: 'Saudi Arabia',
    createdAt: '2026-01-01T08:00:00.000Z',
    passwordHash: hashPassword('demo123'),
  },
  {
    id: 'seed-aarav',
    username: 'Aarav',
    religion: 'Hinduism',
    city: 'Delhi',
    country: 'India',
    createdAt: '2026-01-01T08:05:00.000Z',
    passwordHash: hashPassword('demo123'),
  },
  {
    id: 'seed-noah',
    username: 'Noah',
    religion: 'Christianity',
    city: 'London',
    country: 'UK',
    createdAt: '2026-01-01T08:10:00.000Z',
    passwordHash: hashPassword('demo123'),
  },
  {
    id: 'seed-harpreet',
    username: 'Harpreet',
    religion: 'Sikhism',
    city: 'Amritsar',
    country: 'India',
    createdAt: '2026-01-01T08:15:00.000Z',
    passwordHash: hashPassword('demo123'),
  },
  {
    id: 'seed-tenzin',
    username: 'Tenzin',
    religion: 'Buddhism',
    city: 'Kyoto',
    country: 'Japan',
    createdAt: '2026-01-01T08:20:00.000Z',
    passwordHash: hashPassword('demo123'),
  },
  {
    id: 'seed-maya',
    username: 'Maya',
    religion: 'Atheist',
    city: 'Berlin',
    country: 'Germany',
    createdAt: '2026-01-01T08:25:00.000Z',
    passwordHash: hashPassword('demo123'),
  },
];

function ensureDb(): DbSchema {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    const initial: DbSchema = {
      users: SEED_USERS,
      friendRequests: [],
      messages: [],
    };
    fs.writeFileSync(DB_PATH, JSON.stringify(initial, null, 2), 'utf-8');
    return initial;
  }
  const raw = fs.readFileSync(DB_PATH, 'utf-8');
  return JSON.parse(raw) as DbSchema;
}

let db: DbSchema = ensureDb();

function saveDb() {
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), 'utf-8');
}

export function toPublicUser(u: StoredUser): UserProfile {
  const { passwordHash: _, ...rest } = u;
  return rest;
}

export function getAllUsers(): UserProfile[] {
  return db.users.map(toPublicUser);
}

export function getUserById(id: string): UserProfile | undefined {
  const u = db.users.find((x) => x.id === id);
  return u ? toPublicUser(u) : undefined;
}

export function getReligionCounts(): ReligionCounts {
  const counts: ReligionCounts = {
    Islam: 0,
    Hinduism: 0,
    Christianity: 0,
    Sikhism: 0,
    Buddhism: 0,
    Atheist: 0,
  };
  for (const u of db.users) {
    counts[u.religion] = (counts[u.religion] || 0) + 1;
  }
  return counts;
}

export function registerUser(
  username: string,
  password: string,
  religion: Religion,
  city: string,
  country: string
): { user?: UserProfile; error?: string } {
  const cleanName = username.trim();
  if (!cleanName || cleanName.length < 2) {
    return { error: 'Username must be at least 2 characters.' };
  }
  const existing = db.users.find(
    (u) => u.username.toLowerCase() === cleanName.toLowerCase()
  );
  if (existing) {
    return { error: 'Username already exists. Please log in or choose another.' };
  }
  const newUser: StoredUser = {
    id: crypto.randomUUID(),
    username: cleanName,
    religion,
    city: city.trim() || 'Delhi',
    country: country.trim() || 'India',
    createdAt: new Date().toISOString(),
    passwordHash: hashPassword(password || '123456'),
  };
  db.users.push(newUser);
  saveDb();
  return { user: toPublicUser(newUser) };
}

export function googleLoginCreateCharacter(
  displayName: string,
  email: string,
  religion: Religion,
  city: string,
  country: string
): UserProfile {
  const baseName = (displayName || email.split('@')[0] || 'Explorer').trim();
  let uniqueName = baseName;
  let suffix = 2;
  while (db.users.some((u) => u.username.toLowerCase() === uniqueName.toLowerCase())) {
    uniqueName = `${baseName}${suffix}`;
    suffix++;
  }
  const newUser: StoredUser = {
    id: crypto.randomUUID(),
    username: uniqueName,
    religion,
    city: city.trim() || 'Delhi',
    country: country.trim() || 'India',
    createdAt: new Date().toISOString(),
    passwordHash: hashPassword(`google:${email}:${Date.now()}`),
  };
  db.users.push(newUser);
  saveDb();
  return toPublicUser(newUser);
}

export function loginUser(
  username: string,
  password: string
): { user?: UserProfile; error?: string } {
  const cleanName = username.trim();
  const user = db.users.find(
    (u) => u.username.toLowerCase() === cleanName.toLowerCase()
  );
  if (!user) {
    return { error: 'Account not found.' };
  }
  if (user.passwordHash !== hashPassword(password || '123456')) {
    return { error: 'Incorrect password.' };
  }
  return { user: toPublicUser(user) };
}

export function getFriendRequestsForUser(userId: string): FriendRequest[] {
  return db.friendRequests.filter(
    (fr) => fr.fromUserId === userId || fr.toUserId === userId
  );
}

export function createFriendRequest(
  fromUserId: string,
  toUserId: string
): { request?: FriendRequest; error?: string } {
  if (fromUserId === toUserId) {
    return { error: 'Cannot add yourself.' };
  }
  const existing = db.friendRequests.find(
    (fr) =>
      ((fr.fromUserId === fromUserId && fr.toUserId === toUserId) ||
        (fr.fromUserId === toUserId && fr.toUserId === fromUserId)) &&
      fr.status !== 'declined'
  );
  if (existing) {
    return { request: existing };
  }
  const req: FriendRequest = {
    id: crypto.randomUUID(),
    fromUserId,
    toUserId,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };
  db.friendRequests.push(req);
  saveDb();
  return { request: req };
}

export function respondFriendRequest(
  requestId: string,
  status: 'accepted' | 'declined'
): FriendRequest | undefined {
  const req = db.friendRequests.find((fr) => fr.id === requestId);
  if (!req) return undefined;
  req.status = status;
  saveDb();
  return req;
}

export function getConversation(userA: string, userB: string): ChatMessage[] {
  return db.messages.filter(
    (m) =>
      (m.fromUserId === userA && m.toUserId === userB) ||
      (m.fromUserId === userB && m.toUserId === userA)
  );
}

export function addMessage(
  fromUserId: string,
  toUserId: string,
  text: string
): ChatMessage {
  const msg: ChatMessage = {
    id: crypto.randomUUID(),
    fromUserId,
    toUserId,
    text: text.trim(),
    createdAt: new Date().toISOString(),
  };
  db.messages.push(msg);
  saveDb();
  return msg;
}
