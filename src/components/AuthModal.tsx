import React, { useState } from 'react';
import { RELIGIONS, type Religion, type UserProfile } from '../types';
import { UserPlus, LogIn, Globe } from 'lucide-react';
import { apiAuthGoogle, apiAuthLogin, apiAuthRegister } from '../services/clientApi';

interface AuthModalProps {
  onSuccess: (user: UserProfile) => void;
  onClose?: () => void;
  canClose?: boolean;
}

const RELIGION_DESCRIPTIONS: Record<Religion, { outfit: string; dot: string }> = {
  Islam: { outfit: 'White Thobe & Embroidered Kufi', dot: '#059669' },
  Hinduism: { outfit: 'Saffron Kurta, Tilak & Mala', dot: '#f97316' },
  Christianity: { outfit: 'Navy Attire & Gold Cross', dot: '#2563eb' },
  Sikhism: { outfit: 'Royal Blue Dastar & Kara', dot: '#1d4ed8' },
  Buddhism: { outfit: 'Maroon & Saffron Monastic Robe', dot: '#991b1b' },
  Atheist: { outfit: 'Modern Slate Hoodie & Glasses', dot: '#475569' },
};

export const AuthModal: React.FC<AuthModalProps> = ({ onSuccess, onClose, canClose }) => {
  const [mode, setMode] = useState<'google' | 'register' | 'login'>('google');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [religion, setReligion] = useState<Religion>('Islam');
  const [city, setCity] = useState('Delhi');
  const [country, setCountry] = useState('India');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleOneClickGoogle = async () => {
    setError('');
    setLoading(true);
    try {
      const randomTag = Math.floor(100 + Math.random() * 900);
      const displayName = `GoogleUser${randomTag}`;
      const email = `user${randomTag}@gmail.com`;
      const res = await apiAuthGoogle(displayName, email, religion, city, country);
      if (res.error || !res.user) {
        setError(res.error || 'Google sign-up failed');
      } else {
        onSuccess(res.user);
      }
    } catch {
      setError('Could not complete Google sign-up.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'google') {
      await handleOneClickGoogle();
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res =
        mode === 'register'
          ? await apiAuthRegister(username, password, religion, city, country)
          : await apiAuthLogin(username, password);
      if (res.error || !res.user) {
        setError(res.error || 'Authentication failed');
      } else {
        onSuccess(res.user);
      }
    } catch {
      setError('Could not connect to server.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 50,
        background: 'rgba(15, 23, 42, 0.35)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
    >
      <div className="glass-panel" style={{ width: '100%', maxWidth: 465, padding: 24, background: '#ffffff' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                background: '#eef2ff',
                color: '#2563eb',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Globe size={20} />
            </div>
            <div>
              <h2 style={{ fontSize: 18, fontWeight: 700 }}>Sacred Meadow 3D</h2>
              <p style={{ fontSize: 12, color: '#64748b' }}>
                1-Click Google Sign-Up • Every login spawns a new character
              </p>
            </div>
          </div>
          {canClose && onClose && (
            <button className="btn btn-ghost" onClick={onClose}>
              Close
            </button>
          )}
        </div>

        {/* Mode Tabs */}
        <div style={{ display: 'flex', gap: 6, marginBottom: 14 }}>
          <button
            type="button"
            className={`btn ${mode === 'google' ? 'btn-primary' : 'btn-ghost'}`}
            style={{ flex: 1.2, fontSize: 12 }}
            onClick={() => setMode('google')}
          >
            <span
              style={{
                width: 14,
                height: 14,
                borderRadius: '50%',
                background: 'conic-gradient(#ea4335 0 90deg, #4285f4 90deg 180deg, #34a853 180deg 270deg, #fbbc05 270deg)',
                display: 'inline-block',
                border: '1px solid rgba(255,255,255,0.8)',
              }}
            />
            Google 1-Click
          </button>
          <button
            type="button"
            className={`btn ${mode === 'register' ? 'btn-dark' : 'btn-ghost'}`}
            style={{ flex: 1, fontSize: 12 }}
            onClick={() => setMode('register')}
          >
            <UserPlus size={14} /> Custom
          </button>
          <button
            type="button"
            className={`btn ${mode === 'login' ? 'btn-dark' : 'btn-ghost'}`}
            style={{ flex: 1, fontSize: 12 }}
            onClick={() => setMode('login')}
          >
            <LogIn size={14} /> Sign In
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
          {mode !== 'google' && (
            <>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600, color: '#475569', display: 'block', marginBottom: 4 }}>
                  Username
                </label>
                <input
                  className="input-field"
                  placeholder="e.g. Ibrahim, Priya, Alex"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                />
              </div>

              <div>
                <label style={{ fontSize: 12, fontWeight: 600, color: '#475569', display: 'block', marginBottom: 4 }}>
                  Password
                </label>
                <input
                  type="password"
                  className="input-field"
                  placeholder="Enter a password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
            </>
          )}

          {(mode === 'register' || mode === 'google') && (
            <>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600, color: '#475569', display: 'block', marginBottom: 6 }}>
                  Select Your Religion (Assigns Unique 3D Character)
                </label>
                <div className="religion-grid">
                  {RELIGIONS.map((rel) => {
                    const info = RELIGION_DESCRIPTIONS[rel];
                    return (
                      <button
                        type="button"
                        key={rel}
                        className={`religion-card ${religion === rel ? 'selected' : ''}`}
                        onClick={() => setReligion(rel)}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 13 }}>
                          <span
                            style={{
                              width: 9,
                              height: 9,
                              borderRadius: '50%',
                              background: info.dot,
                              display: 'inline-block',
                            }}
                          />
                          {rel}
                        </div>
                        <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>{info.outfit}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600, color: '#475569', display: 'block', marginBottom: 4 }}>
                    City (For Prayer Times)
                  </label>
                  <input
                    className="input-field"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Delhi"
                  />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600, color: '#475569', display: 'block', marginBottom: 4 }}>
                    Country
                  </label>
                  <input
                    className="input-field"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    placeholder="India"
                  />
                </div>
              </div>
            </>
          )}

          {error && (
            <div style={{ fontSize: 12, color: '#dc2626', background: '#fef2f2', padding: '8px 10px', borderRadius: 8 }}>
              {error}
            </div>
          )}

          <button type="submit" className="btn btn-primary" style={{ padding: '11px 16px', marginTop: 4 }} disabled={loading}>
            {loading
              ? 'Spawning Character...'
              : mode === 'google'
              ? 'Continue with Google (No Email/Password Needed)'
              : mode === 'register'
              ? 'Enter 3D World'
              : 'Sign In & Enter'}
          </button>
        </form>
      </div>
    </div>
  );
};
