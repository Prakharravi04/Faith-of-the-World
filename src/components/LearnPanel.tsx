import React, { useEffect, useState } from 'react';
import type { Religion } from '../types';
import { BookOpen, ChevronLeft, ChevronRight, Lock, Sparkles, Volume2, VolumeX, X } from 'lucide-react';
import { apiGetScripturePage } from '../services/clientApi';

interface ScriptureVerse {
  ref: string;
  original?: string;
  transliteration?: string;
  translation: string;
  hindi?: string;
  urdu?: string;
}

interface ScripturePageData {
  religion: Religion;
  bookTitle: string;
  pageNumber: number;
  totalPages: number;
  chapterTitle: string;
  verses: ScriptureVerse[];
  explanations: {
    en: string;
    hi: string;
    ur: string;
  };
  source: string;
}

const BOOK_META: Record<Religion, { title: string; coverBg: string; accent: string; pdfUrl: string; headerSymbol: string }> = {
  Islam: {
    title: 'The Holy Quran (Complete 604 Pages)',
    coverBg: 'linear-gradient(135deg, #064e3b 0%, #059669 100%)',
    accent: '#059669',
    pdfUrl: 'https://quran.com/1',
    headerSymbol: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ',
  },
  Hinduism: {
    title: 'Shrimad Bhagavad Gita (Complete 700 Shlokas)',
    coverBg: 'linear-gradient(135deg, #9a3412 0%, #f97316 100%)',
    accent: '#ea580c',
    pdfUrl: 'https://www.gitasupersite.iitk.ac.in/',
    headerSymbol: 'ॐ श्री परमात्मने नमः',
  },
  Christianity: {
    title: 'The Holy Bible (Complete Book)',
    coverBg: 'linear-gradient(135deg, #1e3a8a 0%, #2563eb 100%)',
    accent: '#1d4ed8',
    pdfUrl: 'https://www.bible.com/bible/111/GEN.1.NIV',
    headerSymbol: '✝ IN THE BEGINNING',
  },
  Sikhism: {
    title: 'Sri Guru Granth Sahib Ji (1430 Angs)',
    coverBg: 'linear-gradient(135deg, #1e40af 0%, #d97706 100%)',
    accent: '#1d4ed8',
    pdfUrl: 'https://www.srigranth.org/',
    headerSymbol: 'ੴ ਸਤਿ ਨਾਮੁ',
  },
  Buddhism: {
    title: 'The Dhammapada (Complete 423 Verses)',
    coverBg: 'linear-gradient(135deg, #7f1d1d 0%, #b45309 100%)',
    accent: '#991b1b',
    pdfUrl: 'https://www.buddhanet.net/pdf_file/scrndhamma.pdf',
    headerSymbol: '☸ NAMO TASSA BHAGAVATO',
  },
  Atheist: {
    title: 'Cosmos & Humanist Ethics (365 Pages)',
    coverBg: 'linear-gradient(135deg, #334155 0%, #475569 100%)',
    accent: '#475569',
    pdfUrl: 'https://americanhumanist.org/what-is-humanism/manifesto3/',
    headerSymbol: '✦ REASON & COMPASSION',
  },
};

function getUnlockedPage(userId: string, religion: Religion): number {
  const key = `book_start_${userId}_${religion}`;
  let startStr = localStorage.getItem(key);
  const todayStr = new Date().toISOString().slice(0, 10);
  if (!startStr) {
    localStorage.setItem(key, todayStr);
    startStr = todayStr;
  }
  const startMs = new Date(startStr).getTime();
  const todayMs = new Date(todayStr).getTime();
  const diffDays = Math.max(0, Math.floor((todayMs - startMs) / (1000 * 60 * 60 * 24)));
  return diffDays + 1;
}

interface LearnPanelProps {
  userId: string;
  userReligion: Religion;
}

export const LearnPanel: React.FC<LearnPanelProps> = ({ userId, userReligion }) => {
  const [open, setOpen] = useState(false);
  const unlockedPage = getUnlockedPage(userId, userReligion);
  const [currentPage, setCurrentPage] = useState<number>(unlockedPage);
  const [pageData, setPageData] = useState<ScripturePageData | null>(null);
  const [loading, setLoading] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [lang, setLang] = useState<'en' | 'hi' | 'ur'>('en');

  const meta = BOOK_META[userReligion];

  useEffect(() => {
    setCurrentPage(getUnlockedPage(userId, userReligion));
  }, [userId, userReligion]);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    apiGetScripturePage(userReligion, currentPage)
      .then((d) => setPageData(d as ScripturePageData))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [open, userReligion, currentPage]);

  const stopSpeech = () => {
    window.speechSynthesis?.cancel();
    setSpeaking(false);
  };

  const readAloud = () => {
    if (!pageData || !('speechSynthesis' in window)) return;
    if (speaking) {
      stopSpeech();
      return;
    }
    window.speechSynthesis.cancel();
    const verseTexts = pageData.verses
      .map((v) => (lang === 'hi' && v.hindi ? v.hindi : lang === 'ur' && v.urdu ? v.urdu : v.translation))
      .join(' ');
    const exp = pageData.explanations?.[lang] || pageData.explanations?.en || '';
    const utterance = new SpeechSynthesisUtterance(`${pageData.bookTitle}. ${verseTexts}. ${exp}`);
    utterance.lang = lang === 'hi' ? 'hi-IN' : lang === 'ur' ? 'ur-PK' : 'en-US';
    utterance.rate = 0.95;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  return (
    <>
      <button
        className="glass-panel btn mobile-learn-btn"
        style={{
          position: 'fixed',
          top: 64,
          right: 16,
          zIndex: 22,
          padding: '9px 15px',
          color: '#0f172a',
          background: '#fffaf3',
        }}
        onClick={() => setOpen(true)}
      >
        <BookOpen size={16} color={meta.accent} />
        Learn • Page {unlockedPage}
      </button>

      {open && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 55,
            background: 'rgba(15, 23, 42, 0.45)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
        >
          <div
            className="glass-panel"
            style={{
              width: '100%',
              maxWidth: 720,
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              background: '#ffffff',
              borderRadius: 22,
            }}
          >
            <div
              style={{
                background: meta.coverBg,
                color: '#ffffff',
                padding: '18px 24px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, opacity: 0.9, letterSpacing: 0.6 }}>
                  {userReligion.toUpperCase()} • COMPLETE BOOK • 1 PAGE PER DAY
                </div>
                <h2 style={{ fontSize: 20, fontWeight: 800, marginTop: 2 }}>{meta.title}</h2>
              </div>
              <button
                className="btn"
                style={{ background: 'rgba(255,255,255,0.2)', color: '#ffffff', padding: 8 }}
                onClick={() => {
                  stopSpeech();
                  setOpen(false);
                }}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ padding: 24, background: '#fffaf3', overflowY: 'auto', flex: 1 }}>
              {loading || !pageData ? (
                <div style={{ textAlign: 'center', padding: 40, color: '#64748b', fontSize: 14 }}>
                  Opening Complete Page {currentPage}...
                </div>
              ) : (
                <>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: 14,
                      flexWrap: 'wrap',
                      gap: 8,
                    }}
                  >
                    <div>
                      <span
                        style={{
                          fontSize: 12,
                          fontWeight: 700,
                          color: meta.accent,
                          background: 'rgba(15, 23, 42, 0.06)',
                          padding: '4px 10px',
                          borderRadius: 999,
                        }}
                      >
                        Page {pageData.pageNumber} of {pageData.totalPages}
                      </span>
                      <div style={{ fontSize: 15, fontWeight: 700, color: '#0f172a', marginTop: 6 }}>
                        {pageData.chapterTitle}
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      {(['en', 'hi', 'ur'] as const).map((l) => (
                        <button
                          key={l}
                          className={`btn ${lang === l ? 'btn-dark' : 'btn-ghost'}`}
                          style={{ padding: '6px 10px', fontSize: 11 }}
                          onClick={() => setLang(l)}
                        >
                          {l === 'en' ? 'English' : l === 'hi' ? 'हिन्दी' : 'اردو'}
                        </button>
                      ))}
                      <button
                        className="btn btn-dark"
                        style={{ padding: '7px 12px', fontSize: 12 }}
                        onClick={readAloud}
                      >
                        {speaking ? <VolumeX size={15} /> : <Volume2 size={15} />}
                        {speaking ? 'Stop' : 'Read'}
                      </button>
                    </div>
                  </div>

                  {/* Authentic Printed PDF Book Page Sheet */}
                  <div
                    style={{
                      background: '#fffdf7',
                      border: `3px double ${meta.accent}`,
                      borderRadius: 12,
                      padding: '22px 20px',
                      boxShadow: '0 8px 24px rgba(15,23,42,0.08)',
                      fontFamily: 'Georgia, "Times New Roman", serif',
                    }}
                  >
                    <div
                      style={{
                        textAlign: 'center',
                        paddingBottom: 12,
                        marginBottom: 14,
                        borderBottom: `1px solid ${meta.accent}40`,
                      }}
                    >
                      <div style={{ fontSize: 16, fontWeight: 700, color: meta.accent }}>
                        {meta.headerSymbol}
                      </div>
                      <div style={{ fontSize: 12, color: '#64748b', marginTop: 4, fontFamily: 'var(--font-sans)' }}>
                        Official Book Page {pageData.pageNumber} •{' '}
                        <a
                          href={meta.pdfUrl}
                          target="_blank"
                          rel="noreferrer"
                          style={{ color: meta.accent, fontWeight: 700, textDecoration: 'underline' }}
                        >
                          Open / Download Complete PDF Source
                        </a>
                      </div>
                    </div>

                    {pageData.verses.map((v, i) => (
                      <div
                        key={i}
                        style={{
                          paddingBottom: 12,
                          marginBottom: 12,
                          borderBottom: i < pageData.verses.length - 1 ? '1px dashed rgba(15,23,42,0.12)' : 'none',
                        }}
                      >
                        <div style={{ fontSize: 11, fontWeight: 700, color: meta.accent, marginBottom: 4, fontFamily: 'var(--font-sans)' }}>
                          {v.ref}
                        </div>
                        {v.original && (
                          <div
                            style={{
                              fontSize: 20,
                              fontWeight: 700,
                              color: '#0f172a',
                              textAlign: userReligion === 'Islam' ? 'right' : 'left',
                              lineHeight: 1.75,
                              marginBottom: 6,
                            }}
                          >
                            {v.original}
                          </div>
                        )}
                        {v.transliteration && (
                          <div style={{ fontSize: 12, fontStyle: 'italic', color: '#64748b', marginBottom: 4 }}>
                            {v.transliteration}
                          </div>
                        )}
                        <div
                          style={{
                            fontSize: 15,
                            color: '#1e293b',
                            lineHeight: 1.65,
                            textAlign: lang === 'ur' && v.urdu ? 'right' : 'left',
                          }}
                        >
                          {lang === 'hi' && v.hindi
                            ? v.hindi
                            : lang === 'ur' && v.urdu
                            ? v.urdu
                            : v.translation}
                        </div>
                      </div>
                    ))}

                    <div
                      style={{
                        textAlign: 'center',
                        paddingTop: 10,
                        marginTop: 8,
                        borderTop: `1px solid ${meta.accent}40`,
                        fontSize: 12,
                        color: '#64748b',
                      }}
                    >
                      — Page {pageData.pageNumber} of {pageData.totalPages} —
                    </div>
                  </div>

                  {/* Complete Page Explanation in Selected Language */}
                  <div
                    style={{
                      marginTop: 16,
                      padding: 15,
                      borderRadius: 14,
                      background: '#ffffff',
                      border: '2px solid rgba(15,23,42,0.08)',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                        fontSize: 12,
                        fontWeight: 700,
                        color: meta.accent,
                        marginBottom: 6,
                      }}
                    >
                      <Sparkles size={14} /> Complete Page Explanation (
                      {lang === 'en' ? 'English' : lang === 'hi' ? 'हिन्दी' : 'اردو'})
                    </div>
                    <p
                      style={{
                        fontSize: 13.5,
                        color: '#334155',
                        lineHeight: 1.65,
                        textAlign: lang === 'ur' ? 'right' : 'left',
                      }}
                    >
                      {pageData.explanations?.[lang] || pageData.explanations?.en}
                    </p>
                    <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 6 }}>
                      Source: {pageData.source}
                    </div>
                  </div>
                </>
              )}
            </div>

            <div
              style={{
                padding: '14px 24px',
                borderTop: '1px solid rgba(15,23,42,0.08)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                background: '#ffffff',
              }}
            >
              <button
                className="btn btn-ghost"
                disabled={currentPage <= 1}
                onClick={() => {
                  stopSpeech();
                  setCurrentPage((p) => Math.max(1, p - 1));
                }}
              >
                <ChevronLeft size={15} /> Previous Page
              </button>

              <span style={{ fontSize: 12, color: '#64748b', fontWeight: 600 }}>
                {currentPage >= unlockedPage
                  ? `Today's Unlocked Page (${unlockedPage}) • Next unlocks tomorrow`
                  : `Reading Page ${currentPage} of ${unlockedPage} unlocked`}
              </span>

              <button
                className="btn btn-primary"
                style={{
                  background: currentPage >= unlockedPage ? '#94a3b8' : meta.accent,
                  cursor: currentPage >= unlockedPage ? 'not-allowed' : 'pointer',
                }}
                disabled={currentPage >= unlockedPage}
                onClick={() => {
                  stopSpeech();
                  setCurrentPage((p) => Math.min(unlockedPage, p + 1));
                }}
              >
                {currentPage >= unlockedPage ? (
                  <>
                    <Lock size={13} /> Locked Until Tomorrow
                  </>
                ) : (
                  <>
                    Next Page <ChevronRight size={15} />
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
