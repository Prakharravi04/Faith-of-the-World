import React, { useState } from 'react';
import { RELIGIONS, type Religion, type UserProfile } from '../types';
import { Globe, Mail, UserPlus, LogIn } from 'lucide-react';
import { apiAuthGoogle, apiAuthLogin, apiAuthRegister } from '../services/clientApi';

interface AuthModalProps {
  onSuccess: (user: UserProfile) => void;
  onClose?: () => void;
  canClose?: boolean;
  onSignOut?: () => void;
}

const RELIGION_DESCRIPTIONS: Record<Religion, { outfit: string; dot: string }> = {
  Islam: { outfit: 'White Thobe & Embroidered Kufi', dot: '#059669' },
  Hinduism: { outfit: 'Saffron Kurta, Tilak & Mala', dot: '#f97316' },
  Christianity: { outfit: 'Navy Attire & Gold Cross', dot: '#2563eb' },
  Sikhism: { outfit: 'Royal Blue Dastar & Kara', dot: '#1d4ed8' },
  Buddhism: { outfit: 'Maroon & Saffron Monastic Robe', dot: '#991b1b' },
  Atheist: { outfit: 'Modern Slate Hoodie & Glasses', dot: '#475569' },
};

export const AuthModal: React.FC<AuthModalProps> = ({
  onSuccess,
  onClose,
  canClose,
  onSignOut,
}) => {
  const [authMethod, setAuthMethod] = useState<'google' | 'email_signup' | 'email_signin'>('google');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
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
      if (authMethod === 'google') {
        const cleanUsername = username.trim() || `Explorer${Math.floor(100 + Math.random() * 900)}`;
        const googleEmail =
          email.trim() || `${cleanUsername.toLowerCase().replace(/\s+/g, '')}@gmail.com`;
        const res = await apiAuthGoogle(cleanUsername, googleEmail, religion, city, country);
        if (res.error || !res.user) {
          setError(res.error || 'Google sign-in failed.');
        } else {
          onSuccess(res.user);
        }
      } else if (authMethod === 'email_signup') {
        if (!username.trim()) {
          setError('Please create your username.');
          setLoading(false);
          return;
        }
        const res = await apiAuthRegister(
          username.trim(),
          password,
          religion,
          city,
          country,
          email.trim()
        );
        if (res.error || !res.user) {
          setError(res.error || 'Account creation failed.');
        } else {
          onSuccess(res.user);
        }
      } else {
        const res = await apiAuthLogin(email.trim() || username.trim(), password);
        if (res.error || !res.user) {
          setError(res.error || 'Invalid email/username or password.');
        } else {
          onSuccess(res.user);
        }
      }
    } catch {
      setError('Could not connect. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 60,
        background: 'rgba(15, 23, 42, 0.42)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 14,
      }}
    >
      <div
        className="glass-panel"
        style={{
          width: '100%',
          maxWidth: 460,
          maxHeight: '92vh',
          overflowY: 'auto',
          padding: 22,
          background: '#ffffff',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 38,
                height: 38,
                borderRadius: 12,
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
              <h2 style={{ fontSize: 18, fontWeight: 800 }}>Faith of the World</h2>
              <p style={{ fontSize: 12, color: '#64748b' }}>
                Create your 3D character • Saved automatically in browser
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            {canClose && onSignOut && (
              <button type="button" className="btn btn-ghost" style={{ fontSize: 11, padding: '6px 10px' }} onClick={onSignOut}>
                Sign Out
              </button>
            )}
            {canClose && onClose && (
              <button type="button" className="btn btn-ghost" style={{ fontSize: 11, padding: '6px 10px' }} onClick={onClose}>
                Close
              </button>
            )}
          </div>
        </div>

        {/* Method Selector */}
        <div style={{ display: 'flex', gap: 6, marginBottom: 14 }}>
          <button
            type="button"
            className={`btn ${authMethod === 'google' ? 'btn-primary' : 'btn-ghost'}`}
            style={{ flex: 1.2, fontSize: 12, padding: '8px 10px' }}
            onClick={() => setAuthMethod('google')}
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
            Google
          </button>
          <button
            type="button"
            className={`btn ${authMethod === 'email_signup' ? 'btn-dark' : 'btn-ghost'}`}
            style={{ flex: 1, fontSize: 12, padding: '8px 10px' }}
            onClick={() => setAuthMethod('email_signup')}
          >
            <UserPlus size={14} /> Email Sign Up
          </button>
          <button
            type="button"
            className={`btn ${authMethod === 'email_signin' ? 'btn-dark' : 'btn-ghost'}`}
            style={{ flex: 1, fontSize: 12, padding: '8px 10px' }}
            onClick={() => setAuthMethod('email_signin')}
          >
            <LogIn size={14} /> Sign In
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
          {authMethod === 'google' && (
            <>
              <div
                style={{
                  padding: '10px 12px',
                  borderRadius: 12,
                  background: '#eff6ff',
                  border: '1px solid #bfdbfe',
                  fontSize: 12,
                  color: '#1e40af',
                }}
              >
                1 character per Gmail account. Enter your Gmail & create your custom username below.
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600, color: '#475569', display: 'block', marginBottom: 4 }}>
                  Your Gmail Address
                </label>
                <input
                  type="email"
                  className="input-field"
                  placeholder="yourname@gmail.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            </>
          )}

          {authMethod !== 'email_signin' && (
            <div>
              <label style={{ fontSize: 12, fontWeight: 600, color: '#475569', display: 'block', marginBottom: 4 }}>
                Create Your Username
              </label>
              <input
                className="input-field"
                placeholder="e.g. Aarav, Yusuf, Sophia"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required={authMethod === 'email_signup'}
              />
            </div>
          )}

          {authMethod !== 'google' && (
            <>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600, color: '#475569', display: 'block', marginBottom: 4 }}>
                  <Mail size={12} style={{ display: 'inline', marginRight: 4 }} />
                  {authMethod === 'email_signin' ? 'Email or Username' : 'Email Address'}
                </label>
                <input
                  type={authMethod === 'email_signup' ? 'email' : 'text'}
                  className="input-field"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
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
                  placeholder="Enter password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
            </>
          )}

          {authMethod !== 'email_signin' && (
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
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 12.5 }}>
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
                        <div style={{ fontSize: 10.5, color: '#64748b', marginTop: 2 }}>{info.outfit}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600, color: '#475569', display: 'block', marginBottom: 4 }}>
                    City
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
              ? 'Entering World...'
              : authMethod === 'google'
              ? 'Continue with Google & Enter 3D World'
              : authMethod === 'email_signup'
              ? 'Create Account & Enter 3D World'
              : 'Sign In & Enter 3D World'}
          </button>
        </form>
      </div>
    </div>
  );
};
