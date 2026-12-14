import React, { useEffect, useRef, useState } from 'react';
import { WorldEngine, type WorldLiveStats } from './three/WorldEngine';
import type { PrayerStepDef } from './three/PrayerAnimator';
import { AuthModal } from './components/AuthModal';
import { SocialPanel } from './components/SocialPanel';
import { MosqueHud } from './components/MosqueHud';
import { LearnPanel } from './components/LearnPanel';
import { MobileControls } from './components/MobileControls';
import { FAITH_SCHEDULES } from './schedules';
import {
  apiGetFriends,
  apiGetPrayerTimes,
  apiGetWorldState,
  apiRespondFriendRequest,
  apiSendFriendRequest,
} from './services/clientApi';
import {
  RELIGIONS,
  type ChatMessage,
  type FriendRequest,
  type PrayerScheduleItem,
  type PrayerTimesResponse,
  type Religion,
  type ReligionCounts,
  type UserProfile,
} from './types';
import { UserPlus, Radio, Eye, Volume2, VolumeX } from 'lucide-react';
import { religionAudio } from './utils/religionAudio';

const RELIGION_PILL_STYLE: Record<Religion, { bg: string; text: string; dot: string; border: string }> = {
  Islam: { bg: '#059669', text: '#ffffff', dot: '#a7f3d0', border: '#047857' },
  Hinduism: { bg: '#f97316', text: '#ffffff', dot: '#fed7aa', border: '#ea580c' },
  Christianity: { bg: '#ffffff', text: '#0f172a', dot: '#2563eb', border: '#cbd5e1' },
  Buddhism: { bg: '#facc15', text: '#0f172a', dot: '#854d0e', border: '#eab308' },
  Sikhism: { bg: '#2563eb', text: '#ffffff', dot: '#bfdbfe', border: '#1d4ed8' },
  Atheist: { bg: '#64748b', text: '#ffffff', dot: '#e2e8f0', border: '#475569' },
};

function parseMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function App() {
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<WorldEngine | null>(null);

  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() => {
    try {
      const saved = localStorage.getItem('fotw_session_user');
      return saved ? (JSON.parse(saved) as UserProfile) : null;
    } catch {
      return null;
    }
  });
  const [showAuthModal, setShowAuthModal] = useState(() => !localStorage.getItem('fotw_session_user'));
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [religionCounts, setReligionCounts] = useState<ReligionCounts>({
    Islam: 0,
    Hinduism: 0,
    Christianity: 0,
    Sikhism: 0,
    Buddhism: 0,
    Atheist: 0,
  });
  const [liveStats, setLiveStats] = useState<WorldLiveStats | null>(null);

  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [friendRequests, setFriendRequests] = useState<FriendRequest[]>([]);
  const [incomingMsg, setIncomingMsg] = useState<ChatMessage | null>(null);

  const [prayerTimes, setPrayerTimes] = useState<PrayerTimesResponse | null>(null);
  const [activeReligionsPraying, setActiveReligionsPraying] = useState<Religion[]>([]);
  const activeReligionsRef = useRef<Set<Religion>>(new Set());
  const [insideMosqueView, setInsideMosqueView] = useState(false);
  const [activePrayer, setActivePrayer] = useState<PrayerScheduleItem | null>(null);
  const [currentStep, setCurrentStep] = useState<PrayerStepDef | null>(null);
  const [stepProgress, setStepProgress] = useState(0);
  const [redirectNotice, setRedirectNotice] = useState(false);
  const [viewMode, setViewMode] = useState<'third_person' | 'first_person'>('third_person');
  const [musicMuted, setMusicMuted] = useState(false);

  // Initialize 3D WorldEngine
  useEffect(() => {
    if (!canvasRef.current) return;
    const engine = new WorldEngine(canvasRef.current, {
      onSelectUser: (u) => setSelectedUser(u),
      onPrayerStepChange: (step, progress) => {
        setCurrentStep(step);
        setStepProgress(progress);
      },
      onStatsChange: (stats) => setLiveStats(stats),
      onRedirectNotice: (active) => setRedirectNotice(active),
    });
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const refreshWorld = async () => {
    try {
      const data = await apiGetWorldState();
      setUsers(data.users);
      setReligionCounts(data.religionCounts);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    refreshWorld();
  }, []);

  useEffect(() => {
    engineRef.current?.setSelfUserId(currentUser?.id ?? null);
    engineRef.current?.syncUsers(users);
  }, [users, currentUser]);

  // Play religion-specific karaoke background music ONLY for the logged-in user's religion
  useEffect(() => {
    if (!currentUser) {
      religionAudio.stop();
      return;
    }
    const startAudio = () => religionAudio.playForReligion(currentUser.religion);
    startAudio();
    window.addEventListener('pointerdown', startAudio, { once: true });
    return () => {
      window.removeEventListener('pointerdown', startAudio);
    };
  }, [currentUser]);

  useEffect(() => {
    const city = currentUser?.city || 'Delhi';
    const country = currentUser?.country || 'India';
    apiGetPrayerTimes(city, country)
      .then((d) => setPrayerTimes(d))
      .catch(() => {});
  }, [currentUser?.city, currentUser?.country]);

  // Automatic Predefined Schedule Watcher for ALL Religions (No Manual Trigger)
  useEffect(() => {
    const checkAllSchedules = () => {
      const now = new Date();
      const nowMins = now.getHours() * 60 + now.getMinutes();

      // 1. Islam (AlAdhan live times)
      if (prayerTimes) {
        const islamMatch = prayerTimes.prayers.find((p) => {
          const start = parseMinutes(p.time);
          return nowMins >= start && nowMins < start + p.durationMinutes;
        });
        const wasPraying = activeReligionsRef.current.has('Islam');
        if (islamMatch && !wasPraying) {
          activeReligionsRef.current.add('Islam');
          setActivePrayer(islamMatch);
          setInsideMosqueView(true);
          engineRef.current?.setNamazActive(true, islamMatch.durationMinutes);
        } else if (!islamMatch && wasPraying) {
          activeReligionsRef.current.delete('Islam');
          setActivePrayer(null);
          setInsideMosqueView(false);
          engineRef.current?.setNamazActive(false);
        }
      }

      // 2. Hinduism, Christianity, Sikhism, Buddhism (Official daily schedules)
      for (const rel of ['Hinduism', 'Christianity', 'Sikhism', 'Buddhism'] as const) {
        const match = FAITH_SCHEDULES[rel].find((item) => {
          const start = parseMinutes(item.time);
          return nowMins >= start && nowMins < start + item.durationMinutes;
        });
        const wasPraying = activeReligionsRef.current.has(rel);
        if (match && !wasPraying) {
          activeReligionsRef.current.add(rel);
          engineRef.current?.setReligionPrayerActive(rel, true, match.durationMinutes);
        } else if (!match && wasPraying) {
          activeReligionsRef.current.delete(rel);
          engineRef.current?.setReligionPrayerActive(rel, false);
        }
      }

      setActiveReligionsPraying(Array.from(activeReligionsRef.current));
    };

    checkAllSchedules();
    const interval = setInterval(checkAllSchedules, 5000);
    return () => clearInterval(interval);
  }, [prayerTimes]);

  useEffect(() => {
    if (!currentUser) return;
    apiGetFriends(currentUser.id)
      .then((reqs) => setFriendRequests(reqs))
      .catch(() => {});

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
    ws.onopen = () => {
      ws.send(JSON.stringify({ type: 'identify', userId: currentUser.id }));
    };
    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === 'user_joined') {
          setUsers((prev) => (prev.some((u) => u.id === msg.user.id) ? prev : [...prev, msg.user]));
          if (msg.religionCounts) setReligionCounts(msg.religionCounts);
        } else if (msg.type === 'friend_request' || msg.type === 'friend_updated') {
          setFriendRequests((prev) => {
            const idx = prev.findIndex((r) => r.id === msg.request.id);
            if (idx >= 0) {
              const copy = [...prev];
              copy[idx] = msg.request;
              return copy;
            }
            return [...prev, msg.request];
          });
        } else if (msg.type === 'chat_message') {
          setIncomingMsg(msg.message);
        }
      } catch {
        // ignore
      }
    };

    return () => {
      ws.close();
    };
  }, [currentUser]);

  const handleAuthSuccess = (user: UserProfile) => {
    localStorage.setItem('fotw_session_user', JSON.stringify(user));
    setCurrentUser(user);
    setShowAuthModal(false);
    refreshWorld();
  };

  const handleSignOut = () => {
    localStorage.removeItem('fotw_session_user');
    setCurrentUser(null);
    setShowAuthModal(true);
  };

  const handleSendFriendRequest = async (toUserId: string) => {
    if (!currentUser) return;
    const req = await apiSendFriendRequest(currentUser.id, toUserId);
    if (req) {
      setFriendRequests((prev) => (prev.some((r) => r.id === req.id) ? prev : [...prev, req]));
    }
  };

  const handleRespondRequest = async (requestId: string, status: 'accepted' | 'declined') => {
    const updated = await apiRespondFriendRequest(requestId, status);
    if (updated) {
      setFriendRequests((prev) => prev.map((r) => (r.id === requestId ? updated : r)));
    }
  };

  const toggleInsideView = () => {
    const next = !insideMosqueView;
    setInsideMosqueView(next);
    engineRef.current?.setInsideMosqueView(next);
  };

  const toggleViewMode = () => {
    const next = viewMode === 'third_person' ? 'first_person' : 'third_person';
    setViewMode(next);
    engineRef.current?.setViewMode(next);
  };

  const toggleMusic = () => {
    const next = !musicMuted;
    setMusicMuted(next);
    religionAudio.setMuted(next);
  };

  const totalLive = users.length;
  const totalPraying = liveStats
    ? Object.values(liveStats).reduce((acc, s) => acc + s.praying, 0)
    : 0;
  const totalRoaming = Math.max(0, totalLive - totalPraying);

  return (
    <div style={{ position: 'relative', width: '100vw', height: '100vh' }}>
      {/* 3D Infinite White Grid World Canvas */}
      <div ref={canvasRef} style={{ width: '100%', height: '100%' }} />

      {/* Top HUD: D3 Motion Pro Dock + Live Tabular Counters + Distribution Progress */}
      <div
        className="d3-dock"
        style={{
          position: 'fixed',
          top: 12,
          left: 16,
          zIndex: 20,
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
          maxWidth: 'calc(100vw - 165px)',
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
          <div
            className="pill-badge tnum"
            style={{ background: '#141416', color: '#ffffff', borderColor: '#27272a' }}
          >
            <Radio size={13} color="#22c55e" />
            <span>Live: {totalLive}</span>
            <span style={{ opacity: 0.55 }}>•</span>
            <span style={{ color: '#86efac' }}>Praying: {totalPraying}</span>
            <span style={{ opacity: 0.55 }}>•</span>
            <span style={{ color: '#93c5fd' }}>Roaming: {totalRoaming}</span>
          </div>

          {RELIGIONS.map((rel) => {
            const style = RELIGION_PILL_STYLE[rel];
            const stat = liveStats?.[rel];
            const count = religionCounts[rel] ?? 0;
            return (
              <div
                key={rel}
                className="pill-badge"
                style={{
                  background: style.bg,
                  color: style.text,
                  borderColor: style.border,
                }}
                title={`${rel}: ${count} total, ${stat?.praying ?? 0} praying, ${stat?.roaming ?? count} roaming`}
              >
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    background: style.dot,
                  }}
                />
                <span>
                  {rel}: <strong>{count}</strong>
                </span>
                {stat && stat.praying > 0 && (
                  <span style={{ fontSize: 10, opacity: 0.9 }}>({stat.praying} praying)</span>
                )}
              </div>
            );
          })}

          <button
            className="pill-badge"
            style={{
              cursor: 'pointer',
              background: '#0f172a',
              color: '#ffffff',
              borderColor: '#0f172a',
            }}
            onClick={toggleViewMode}
            title="Switch between 3rd Person Overhead and 1st Person Character View"
          >
            <Eye size={13} />
            {viewMode === 'first_person' ? '1st Person POV' : '3rd Person View'}
          </button>

          {currentUser && (
            <button
              className="pill-badge"
              style={{
                cursor: 'pointer',
                background: musicMuted ? '#64748b' : '#2563eb',
                color: '#ffffff',
                borderColor: 'transparent',
              }}
              onClick={toggleMusic}
              title={religionAudio.getTrackLabel(currentUser.religion)}
            >
              {musicMuted ? <VolumeX size={13} /> : <Volume2 size={13} />}
              {musicMuted ? 'Music Off' : `${currentUser.religion} Karaoke`}
            </button>
          )}

          <button
            className="pill-badge"
            style={{
              cursor: 'pointer',
              background: currentUser ? RELIGION_PILL_STYLE[currentUser.religion].bg : '#0f172a',
              color: currentUser ? RELIGION_PILL_STYLE[currentUser.religion].text : '#ffffff',
              borderColor: currentUser ? RELIGION_PILL_STYLE[currentUser.religion].border : '#0f172a',
            }}
            onClick={() => setShowAuthModal(true)}
          >
            <UserPlus size={13} />
            {currentUser ? `${currentUser.username} (${currentUser.religion})` : 'Create Account'}
          </button>
        </div>

        {/* Visual Global Religion Distribution Bar */}
        {totalLive > 0 && (
          <div
            style={{
              display: 'flex',
              height: 6,
              width: 'min(520px, 100%)',
              borderRadius: 999,
              overflow: 'hidden',
              background: 'rgba(255,255,255,0.6)',
              boxShadow: '0 2px 6px rgba(15,23,42,0.12)',
            }}
          >
            {RELIGIONS.map((rel) => {
              const count = religionCounts[rel] ?? 0;
              if (count === 0) return null;
              const pct = (count / Math.max(1, Object.values(religionCounts).reduce((a, b) => a + b, 0))) * 100;
              return (
                <div
                  key={rel}
                  style={{
                    width: `${pct}%`,
                    background: RELIGION_PILL_STYLE[rel].bg === '#ffffff' ? '#3b82f6' : RELIGION_PILL_STYLE[rel].bg,
                    transition: 'width 0.3s ease',
                  }}
                  title={`${rel}: ${Math.round(pct)}%`}
                />
              );
            })}
          </div>
        )}
      </div>

      {/* Skyward Light Redirect Notice */}
      {redirectNotice && (
        <div
          className="pill-badge"
          style={{
            position: 'fixed',
            top: 86,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 30,
            background: '#0f172a',
            color: '#fef08a',
            padding: '8px 16px',
          }}
        >
          Sacred Skyward Light is guiding you back to the community meadow!
        </div>
      )}

      {/* Minimizable Automatic Prayer Schedules HUD */}
      <MosqueHud
        prayerTimes={prayerTimes}
        activePrayer={activePrayer}
        activeReligionsPraying={activeReligionsPraying}
        insideMosqueView={insideMosqueView}
        currentStep={currentStep}
        stepProgress={stepProgress}
        userReligion={currentUser?.religion ?? 'Islam'}
        onToggleInsideView={toggleInsideView}
      />

      {/* Right-hand Systematic Scripture Book Reader (1 Page/Day from Page 1) */}
      <LearnPanel
        userId={currentUser?.id ?? 'guest'}
        userReligion={currentUser?.religion ?? 'Islam'}
      />

      {/* Social & Chat HUD */}
      {currentUser && (
        <SocialPanel
          currentUser={currentUser}
          users={users}
          selectedUser={selectedUser}
          friendRequests={friendRequests}
          onCloseSelected={() => setSelectedUser(null)}
          onSelectUser={(u) => setSelectedUser(u)}
          onSendFriendRequest={handleSendFriendRequest}
          onRespondRequest={handleRespondRequest}
          incomingMessageSignal={incomingMsg}
        />
      )}

      {/* Subtle Movement Hint (Desktop Only) */}
      {!selectedUser && (
        <div
          className="pill-badge desktop-hint"
          style={{
            position: 'fixed',
            bottom: 16,
            left: 16,
            zIndex: 15,
            fontSize: 11,
            color: '#475569',
          }}
        >
          WASD / Arrows or Click Grid to Move • Shift+Drag to Pan • Click Character to Chat
        </div>
      )}

      {/* Mobile Touch D-Pad for Android & iOS */}
      {currentUser && (
        <MobileControls onMove={(fwd, str) => engineRef.current?.setVirtualInput(fwd, str)} />
      )}

      {/* Account Creation / Login Modal */}
      {showAuthModal && (
        <AuthModal
          onSuccess={handleAuthSuccess}
          canClose={Boolean(currentUser)}
          onClose={() => setShowAuthModal(false)}
          onSignOut={handleSignOut}
        />
      )}
    </div>
  );
}

export default App;
