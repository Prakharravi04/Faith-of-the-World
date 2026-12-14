import React, { useState } from 'react';
import type { PrayerScheduleItem, PrayerTimesResponse, Religion } from '../types';
import type { PrayerStepDef } from '../three/PrayerAnimator';
import { FAITH_SCHEDULES } from '../schedules';
import { Clock, MapPin, ChevronUp, ChevronDown, Eye } from 'lucide-react';

interface MosqueHudProps {
  prayerTimes: PrayerTimesResponse | null;
  activePrayer: PrayerScheduleItem | null;
  activeReligionsPraying: Religion[];
  insideMosqueView: boolean;
  currentStep: PrayerStepDef | null;
  stepProgress: number;
  userReligion: Religion;
  onToggleInsideView: () => void;
}

const SCHEDULE_TABS: Religion[] = ['Islam', 'Hinduism', 'Christianity', 'Sikhism', 'Buddhism'];

export const MosqueHud: React.FC<MosqueHudProps> = ({
  prayerTimes,
  activePrayer,
  activeReligionsPraying,
  insideMosqueView,
  currentStep,
  stepProgress,
  userReligion,
  onToggleInsideView,
}) => {
  const [minimized, setMinimized] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  const [tab, setTab] = useState<Religion>(
    userReligion === 'Atheist' ? 'Islam' : userReligion
  );

  const islamPraying = activeReligionsPraying.includes('Islam');
  const activeTabPraying = activeReligionsPraying.includes(tab);

  return (
    <>
      {/* Top-Left Minimizable Automatic Prayer Schedules Panel (No Manual Triggers) */}
      <div
        className="glass-panel mobile-schedule-panel"
        style={{
          position: 'fixed',
          top: 108,
          left: 16,
          zIndex: 20,
          width: minimized ? 220 : 286,
          padding: minimized ? '9px 12px' : 14,
          transition: 'all 0.15s ease',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            cursor: 'pointer',
          }}
          onClick={() => setMinimized((m) => !m)}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 13 }}>
            <Clock size={15} color="#059669" />
            Daily Prayer Schedules
          </div>
          <button
            type="button"
            className="btn btn-ghost"
            style={{ padding: '2px 6px' }}
            aria-label={minimized ? 'Expand schedule' : 'Minimize schedule'}
          >
            {minimized ? <ChevronDown size={15} /> : <ChevronUp size={15} />}
          </button>
        </div>

        {!minimized && (
          <div style={{ marginTop: 10 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 10 }}>
              {SCHEDULE_TABS.map((rel) => {
                const isLive = activeReligionsPraying.includes(rel);
                return (
                  <button
                    key={rel}
                    type="button"
                    className={`btn ${tab === rel ? 'btn-dark' : 'btn-ghost'}`}
                    style={{ padding: '4px 7px', fontSize: 10.5 }}
                    onClick={() => setTab(rel)}
                  >
                    {rel}
                    {isLive && (
                      <span
                        style={{
                          width: 6,
                          height: 6,
                          borderRadius: '50%',
                          background: '#4ade80',
                          display: 'inline-block',
                        }}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {tab === 'Islam' && prayerTimes && (
              <>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    fontSize: 11,
                    color: '#475569',
                    marginBottom: 8,
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <MapPin size={12} />
                    {prayerTimes.city}, {prayerTimes.country}
                  </span>
                  <span style={{ color: '#64748b', fontWeight: 600 }}>AlAdhan</span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {prayerTimes.prayers.map((p) => {
                    const isCurrent = activePrayer?.name === p.name && islamPraying;
                    return (
                      <div
                        key={p.name}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: '5px 8px',
                          borderRadius: 8,
                          fontSize: 12,
                          background: isCurrent ? '#ecfdf5' : 'rgba(248, 250, 252, 0.85)',
                          border: isCurrent ? '1px solid #10b981' : '1px solid transparent',
                          fontWeight: isCurrent ? 700 : 500,
                        }}
                      >
                        <span>
                          {p.name}{' '}
                          <span style={{ fontSize: 10, color: '#64748b' }}>({p.durationMinutes}m)</span>
                        </span>
                        <span style={{ fontVariantNumeric: 'tabular-nums' }}>{p.time}</span>
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {tab !== 'Islam' && tab !== 'Atheist' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div style={{ fontSize: 11, color: '#64748b', marginBottom: 2 }}>
                  Official {tab} Daily Rituals (Auto-Triggered)
                </div>
                {FAITH_SCHEDULES[tab].map((item) => (
                  <div
                    key={item.name}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '5px 8px',
                      borderRadius: 8,
                      fontSize: 12,
                      background: activeTabPraying ? '#fff7ed' : 'rgba(248, 250, 252, 0.85)',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600 }}>{item.name}</div>
                      <div style={{ fontSize: 10, color: '#64748b' }}>
                        {item.ritual} ({item.durationMinutes}m)
                      </div>
                    </div>
                    <span style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}>{item.time}</span>
                  </div>
                ))}
              </div>
            )}

            <div
              style={{
                marginTop: 10,
                padding: '6px 8px',
                borderRadius: 8,
                background: 'rgba(15, 23, 42, 0.04)',
                fontSize: 11,
                color: '#475569',
                textAlign: 'center',
              }}
            >
              {activeReligionsPraying.length > 0
                ? `Active Prayer: ${activeReligionsPraying.join(', ')}`
                : 'Automatic schedule active — users enter sacred places at designated times.'}
            </div>

            {islamPraying && (
              <button
                className="btn btn-dark"
                style={{ width: '100%', fontSize: 12, marginTop: 8 }}
                onClick={onToggleInsideView}
              >
                <Eye size={14} /> {insideMosqueView ? 'View Whole Grid' : 'View Inside Mosque'}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Mosque Interior Prayer Sequence Overlay (when Islam's scheduled Namaz is active) */}
      {islamPraying && currentStep && (
        <div
          className="glass-panel"
          style={{
            position: 'fixed',
            bottom: 24,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 24,
            width: 'min(480px, calc(100vw - 32px))',
            padding: '14px 18px',
            background: 'rgba(255, 255, 255, 0.94)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <span
              style={{
                fontSize: 11,
                fontWeight: 700,
                padding: '3px 8px',
                borderRadius: 999,
                background: currentStep.phase === 'Wudu' ? '#e0f2fe' : '#ecfdf5',
                color: currentStep.phase === 'Wudu' ? '#0284c7' : '#059669',
              }}
            >
              {currentStep.phase.toUpperCase()} • {activePrayer?.name ?? 'Namaz'} (
              {activePrayer?.durationMinutes ?? 10} min)
            </span>
            <span style={{ fontSize: 16, fontWeight: 700, color: '#0f172a' }}>{currentStep.arabic}</span>
          </div>

          <div style={{ fontSize: 15, fontWeight: 700, color: '#0f172a' }}>{currentStep.title}</div>
          <div style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>{currentStep.description}</div>

          <div
            style={{
              height: 6,
              borderRadius: 999,
              background: '#e2e8f0',
              overflow: 'hidden',
              marginTop: 10,
            }}
          >
            <div
              style={{
                height: '100%',
                width: `${Math.round(stepProgress * 100)}%`,
                background: currentStep.phase === 'Wudu' ? '#0ea5e9' : '#059669',
                transition: 'width 0.25s linear',
              }}
            />
          </div>
        </div>
      )}
    </>
  );
};
