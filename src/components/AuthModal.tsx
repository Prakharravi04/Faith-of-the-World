import React, { useState } from 'react';
import { RELIGIONS, type Religion, type UserProfile } from '../types';
import { UserPlus, LogIn, Globe } from 'lucide-react';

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
  const [mode, setMode] = useState<'register' | 'login' | 'google'>('register');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [googleEmail, setGoogleEmail] = useState('');
  const [googleName, setGoogleName] = useState('');
  const [religion, setReligion] = useState<Religion>('Islam');
  const [city, setCity] = useState('Delhi');
  const [country, setCountry] = useState('India');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint =
        mode === 'google'
          ? '/api/auth/google'
          : mode === 'register'
          ? '/api/auth/register'
          : '/api/auth/login';

      const body =
        mode === 'google'
          ? { displayName: googleName, email: googleEmail, religion, city, country }
          : mode === 'register'
          ? { username, password, religion, city, country }
          : { username, password };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Authentication failed');
      } else {
        onSuccess(data.user);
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
                background: '#ecfdf5',
                color: '#059669',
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
                Every login creates a new character in the world
              </p>
            </div>
          </div>
          {canClose && onClose && (
            <button className="btn btn-ghost" onClick={onClose}>
              Close
            </button>
          )}
        </div>

        {/* Direct Google Sign-In Button */}
        <button
          type="button"
          className="btn"
          style={{
            width: '100%',
            padding: '10px 14px',
            marginBottom: 12,
            background: mode === 'google' ? '#eff6ff' : '#ffffff',
            border: mode === 'google' ? '2px solid #2563eb' : '1px solid rgba(15,23,42,0.16)',
            color: '#0f172a',
            fontWeight: 700,
          }}
          onClick={() => setMode('google')}
        >
          <span
            style={{
              width: 18,
              height: 18,
              borderRadius: '50%',
              background: 'conic-gradient(#ea4335 0 90deg, #4285f4 90deg 180deg, #34a853 180deg 270deg, #fbbc05 270deg)',
              display: 'inline-block',
            }}
          />
          Continue with Google (Creates New Character)
        </button>

        <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
          <button
            type="button"
            className={`btn ${mode === 'register' ? 'btn-dark' : 'btn-ghost'}`}
            style={{ flex: 1 }}
            onClick={() => setMode('register')}
          >
            <UserPlus size={15} /> Create Account
          </button>
          <button
            type="button"
            className={`btn ${mode === 'login' ? 'btn-dark' : 'btn-ghost'}`}
            style={{ flex: 1 }}
            onClick={() => setMode('login')}
          >
            <LogIn size={15} /> Sign In
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
          {mode === 'google' ? (
            <>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600, color: '#475569', display: 'block', marginBottom: 4 }}>
                  Google Email
                </label>
                <input
                  type="email"
                  className="input-field"
                  placeholder="you@gmail.com"
                  value={googleEmail}
                  onChange={(e) => setGoogleEmail(e.target.value)}
                  required
                />
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600, color: '#475569', display: 'block', marginBottom: 4 }}>
                  Character Name
                </label>
                <input
                  className="input-field"
                  placeholder="Your display name"
                  value={googleName}
                  onChange={(e) => setGoogleName(e.target.value)}
                  required
                />
              </div>
            </>
          ) : (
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
              ? 'Creating Character...'
              : mode === 'google'
              ? 'Sign in with Google & Spawn Character'
              : mode === 'register'
              ? 'Enter 3D World'
              : 'Sign In & Enter'}
          </button>
        </form>
      </div>
    </div>
  );
};
