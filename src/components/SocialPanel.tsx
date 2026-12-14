import React, { useEffect, useRef, useState } from 'react';
import type { ChatMessage, FriendRequest, UserProfile } from '../types';
import {
  Check,
  Image as ImageIcon,
  MessageCircle,
  Mic,
  Send,
  Square,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { apiGetMessages, apiSendMessage } from '../services/clientApi';

interface SocialPanelProps {
  currentUser: UserProfile;
  users: UserProfile[];
  selectedUser: UserProfile | null;
  friendRequests: FriendRequest[];
  onCloseSelected: () => void;
  onSelectUser: (u: UserProfile) => void;
  onSendFriendRequest: (toUserId: string) => void;
  onRespondRequest: (requestId: string, status: 'accepted' | 'declined') => void;
  incomingMessageSignal: ChatMessage | null;
}

export const SocialPanel: React.FC<SocialPanelProps> = ({
  currentUser,
  users,
  selectedUser,
  friendRequests,
  onCloseSelected,
  onSendFriendRequest,
  onRespondRequest,
  incomingMessageSignal,
}) => {
  const [chatHubOpen, setChatHubOpen] = useState(false);
  const [activeChatUser, setActiveChatUser] = useState<UserProfile | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [recording, setRecording] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const pendingIncoming = friendRequests.filter(
    (fr) => fr.toUserId === currentUser.id && fr.status === 'pending'
  );

  const acceptedFriendIds = friendRequests
    .filter((fr) => fr.status === 'accepted')
    .map((fr) => (fr.fromUserId === currentUser.id ? fr.toUserId : fr.fromUserId));

  const friendUsers = users.filter((u) => acceptedFriendIds.includes(u.id));
  const otherUsers = users.filter(
    (u) => u.id !== currentUser.id && !acceptedFriendIds.includes(u.id)
  );

  const getRelation = (otherId: string) =>
    friendRequests.find(
      (fr) =>
        (fr.fromUserId === currentUser.id && fr.toUserId === otherId) ||
        (fr.fromUserId === otherId && fr.toUserId === currentUser.id)
    );

  useEffect(() => {
    if (!activeChatUser) return;
    apiGetMessages(currentUser.id, activeChatUser.id)
      .then((msgs) => setMessages(msgs))
      .catch(() => {});
  }, [activeChatUser, currentUser.id]);

  useEffect(() => {
    if (!incomingMessageSignal || !activeChatUser) return;
    const isRelevant =
      (incomingMessageSignal.fromUserId === currentUser.id &&
        incomingMessageSignal.toUserId === activeChatUser.id) ||
      (incomingMessageSignal.fromUserId === activeChatUser.id &&
        incomingMessageSignal.toUserId === currentUser.id);
    if (isRelevant) {
      setMessages((prev) =>
        prev.some((m) => m.id === incomingMessageSignal.id)
          ? prev
          : [...prev, incomingMessageSignal]
      );
    }
  }, [incomingMessageSignal, activeChatUser, currentUser.id]);

  const sendMessage = async (e?: React.FormEvent, imageData?: string, audioData?: string) => {
    e?.preventDefault();
    if (!activeChatUser) return;
    if (!draft.trim() && !imageData && !audioData) return;
    const text = draft;
    if (!imageData && !audioData) setDraft('');
    const msg = await apiSendMessage(currentUser.id, activeChatUser.id, text, imageData, audioData);
    setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        sendMessage(undefined, reader.result, undefined);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const toggleVoiceRecording = async () => {
    if (recording && recorderRef.current) {
      recorderRef.current.stop();
      setRecording(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks, { type: 'audio/webm' });
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string') {
            sendMessage(undefined, undefined, reader.result);
          }
        };
        reader.readAsDataURL(blob);
      };
      recorder.start();
      recorderRef.current = recorder;
      setRecording(true);
    } catch {
      alert('Microphone permission is required to send voice recordings.');
    }
  };

  const openChatWith = (u: UserProfile) => {
    setActiveChatUser(u);
    setChatHubOpen(true);
  };

  return (
    <>
      {/* Top-right / Mobile Bottom-right Friends Trigger */}
      <div
        className="mobile-hide-top-right"
        style={{
          position: 'fixed',
          top: 16,
          right: 16,
          zIndex: 25,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-end',
          gap: 8,
        }}
      >
        <button
          className="glass-panel btn"
          style={{ padding: '9px 14px', color: '#0f172a' }}
          onClick={() => setChatHubOpen(true)}
        >
          <Users size={16} />
          Friends ({friendUsers.length})
          {pendingIncoming.length > 0 && (
            <span
              style={{
                background: '#ef4444',
                color: '#fff',
                borderRadius: 999,
                padding: '1px 6px',
                fontSize: 11,
              }}
            >
              {pendingIncoming.length}
            </span>
          )}
        </button>
      </div>

      {/* Selected Character Mini Card */}
      {selectedUser && selectedUser.id !== currentUser.id && !chatHubOpen && (
        <div
          className="glass-panel"
          style={{
            position: 'fixed',
            bottom: 20,
            left: 20,
            zIndex: 25,
            width: 280,
            padding: 16,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
            <div>
              <div style={{ fontSize: 16, fontWeight: 700 }}>{selectedUser.username}</div>
              <div style={{ fontSize: 12, color: '#059669', fontWeight: 600 }}>
                {selectedUser.religion} • {selectedUser.city}
              </div>
            </div>
            <button className="btn btn-ghost" style={{ padding: 4 }} onClick={onCloseSelected}>
              <X size={14} />
            </button>
          </div>

          <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
            {(() => {
              const rel = getRelation(selectedUser.id);
              if (!rel || rel.status === 'declined') {
                return (
                  <button
                    className="btn btn-primary"
                    style={{ flex: 1 }}
                    onClick={() => onSendFriendRequest(selectedUser.id)}
                  >
                    <UserPlus size={14} /> Send Friend Request
                  </button>
                );
              }
              if (rel.status === 'pending') {
                if (rel.toUserId === currentUser.id) {
                  return (
                    <button
                      className="btn btn-primary"
                      style={{ flex: 1 }}
                      onClick={() => onRespondRequest(rel.id, 'accepted')}
                    >
                      <Check size={14} /> Accept Request
                    </button>
                  );
                }
                return (
                  <button className="btn btn-ghost" style={{ flex: 1 }} disabled>
                    Request Sent (Pending)
                  </button>
                );
              }
              return (
                <button
                  className="btn btn-dark"
                  style={{ flex: 1 }}
                  onClick={() => openChatWith(selectedUser)}
                >
                  <MessageCircle size={14} /> Open Full Chat
                </button>
              );
            })()}
          </div>
        </div>
      )}

      {/* FULL-SCREEN DEDICATED FRIENDS & CHAT INTERFACE */}
      {chatHubOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 65,
            background: '#f7f7f5',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          {/* Header */}
          <div
            style={{
              padding: '14px 20px',
              background: '#ffffff',
              borderBottom: '1px solid rgba(0,0,0,0.08)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Users size={20} color="#2563eb" />
              <div>
                <h2 style={{ fontSize: 17, fontWeight: 800 }}>Friends & Private Messaging</h2>
                <p style={{ fontSize: 12, color: '#64748b' }}>
                  Send text, pictures, and voice recordings with accepted friends
                </p>
              </div>
            </div>
            <button
              className="btn btn-dark"
              onClick={() => setChatHubOpen(false)}
            >
              <X size={16} /> Back to 3D World
            </button>
          </div>

          {/* Body: Left Friends Sidebar + Right Full Chat */}
          <div
            style={{
              flex: 1,
              display: 'grid',
              gridTemplateColumns: 'minmax(240px, 320px) 1fr',
              overflow: 'hidden',
            }}
          >
            {/* Left Sidebar */}
            <div
              style={{
                background: '#ffffff',
                borderRight: '1px solid rgba(0,0,0,0.08)',
                padding: 16,
                overflowY: 'auto',
                display: 'flex',
                flexDirection: 'column',
                gap: 16,
              }}
            >
              {/* Incoming Requests */}
              {pendingIncoming.length > 0 && (
                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: '#ef4444', marginBottom: 6 }}>
                    INCOMING FRIEND REQUESTS ({pendingIncoming.length})
                  </div>
                  {pendingIncoming.map((fr) => {
                    const sender = users.find((u) => u.id === fr.fromUserId);
                    if (!sender) return null;
                    return (
                      <div
                        key={fr.id}
                        style={{
                          padding: 10,
                          borderRadius: 12,
                          background: '#fef2f2',
                          marginBottom: 6,
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                        }}
                      >
                        <div>
                          <div style={{ fontSize: 13, fontWeight: 700 }}>{sender.username}</div>
                          <div style={{ fontSize: 11, color: '#64748b' }}>{sender.religion}</div>
                        </div>
                        <div style={{ display: 'flex', gap: 4 }}>
                          <button
                            className="btn btn-primary"
                            style={{ padding: '5px 9px', fontSize: 11 }}
                            onClick={() => onRespondRequest(fr.id, 'accepted')}
                          >
                            Accept
                          </button>
                          <button
                            className="btn btn-ghost"
                            style={{ padding: '5px 8px', fontSize: 11 }}
                            onClick={() => onRespondRequest(fr.id, 'declined')}
                          >
                            <X size={12} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Accepted Friends */}
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b', marginBottom: 6 }}>
                  YOUR FRIENDS ({friendUsers.length})
                </div>
                {friendUsers.length === 0 ? (
                  <p style={{ fontSize: 12, color: '#94a3b8' }}>
                    No friends yet. Send a friend request below!
                  </p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {friendUsers.map((fu) => (
                      <button
                        key={fu.id}
                        className={`btn ${activeChatUser?.id === fu.id ? 'btn-primary' : 'btn-ghost'}`}
                        style={{ justifyContent: 'space-between', width: '100%', padding: '10px 12px' }}
                        onClick={() => setActiveChatUser(fu)}
                      >
                        <div style={{ textAlign: 'left' }}>
                          <div style={{ fontSize: 13, fontWeight: 700 }}>{fu.username}</div>
                          <div style={{ fontSize: 11, opacity: 0.8 }}>{fu.religion} • {fu.city}</div>
                        </div>
                        <MessageCircle size={15} />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Other Real Users to Add */}
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b', marginBottom: 6 }}>
                  COMMUNITY MEMBERS ({otherUsers.length})
                </div>
                {otherUsers.length === 0 ? (
                  <p style={{ fontSize: 12, color: '#94a3b8' }}>No other registered users yet.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {otherUsers.map((u) => {
                      const rel = getRelation(u.id);
                      return (
                        <div
                          key={u.id}
                          style={{
                            padding: '8px 10px',
                            borderRadius: 12,
                            background: '#f8fafc',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                          }}
                        >
                          <div>
                            <div style={{ fontSize: 13, fontWeight: 600 }}>{u.username}</div>
                            <div style={{ fontSize: 11, color: '#64748b' }}>{u.religion}</div>
                          </div>
                          {!rel || rel.status === 'declined' ? (
                            <button
                              className="btn btn-dark"
                              style={{ padding: '5px 10px', fontSize: 11 }}
                              onClick={() => onSendFriendRequest(u.id)}
                            >
                              <UserPlus size={12} /> Add
                            </button>
                          ) : (
                            <span style={{ fontSize: 11, color: '#64748b', fontWeight: 600 }}>Pending</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Right Full-Height Chat Box */}
            <div style={{ display: 'flex', flexDirection: 'column', background: '#f7f7f5', overflow: 'hidden' }}>
              {!activeChatUser ? (
                <div
                  style={{
                    flex: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#64748b',
                    padding: 24,
                    textAlign: 'center',
                  }}
                >
                  <MessageCircle size={42} color="#94a3b8" />
                  <h3 style={{ fontSize: 17, fontWeight: 700, marginTop: 10, color: '#0f172a' }}>
                    Select a Friend to Chat
                  </h3>
                  <p style={{ fontSize: 13, maxWidth: 360, marginTop: 4 }}>
                    Once a friend request is accepted, select them from the left panel to share messages, pictures, and voice recordings.
                  </p>
                </div>
              ) : (
                <>
                  <div
                    style={{
                      padding: '12px 18px',
                      background: '#ffffff',
                      borderBottom: '1px solid rgba(0,0,0,0.08)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 15, fontWeight: 800 }}>{activeChatUser.username}</div>
                      <div style={{ fontSize: 12, color: '#64748b' }}>
                        {activeChatUser.religion} • {activeChatUser.city}
                      </div>
                    </div>
                  </div>

                  <div
                    style={{
                      flex: 1,
                      padding: 18,
                      overflowY: 'auto',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 10,
                    }}
                  >
                    {messages.length === 0 && (
                      <div style={{ textAlign: 'center', color: '#94a3b8', marginTop: 60, fontSize: 13 }}>
                        Start your conversation with {activeChatUser.username}!
                      </div>
                    )}
                    {messages.map((m) => {
                      const mine = m.fromUserId === currentUser.id;
                      return (
                        <div
                          key={m.id}
                          style={{
                            alignSelf: mine ? 'flex-end' : 'flex-start',
                            maxWidth: '72%',
                            padding: '10px 14px',
                            borderRadius: 16,
                            background: mine ? '#2563eb' : '#ffffff',
                            color: mine ? '#ffffff' : '#0f172a',
                            boxShadow: '0 2px 8px rgba(0,0,0,0.05)',
                          }}
                        >
                          {m.imageData && (
                            <img
                              src={m.imageData}
                              alt="Shared attachment"
                              style={{
                                maxWidth: '100%',
                                maxHeight: 240,
                                borderRadius: 10,
                                marginBottom: m.text ? 6 : 0,
                                display: 'block',
                              }}
                            />
                          )}
                          {m.audioData && (
                            <audio
                              controls
                              src={m.audioData}
                              style={{ maxWidth: 240, height: 36, marginBottom: m.text ? 6 : 0 }}
                            />
                          )}
                          {m.text && <div style={{ fontSize: 13.5, lineHeight: 1.45 }}>{m.text}</div>}
                        </div>
                      );
                    })}
                  </div>

                  {/* Rich Input Bar: Picture + Voice + Text */}
                  <form
                    onSubmit={(e) => sendMessage(e)}
                    style={{
                      padding: '12px 16px',
                      background: '#ffffff',
                      borderTop: '1px solid rgba(0,0,0,0.08)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      style={{ display: 'none' }}
                      onChange={handleImageUpload}
                    />
                    <button
                      type="button"
                      className="btn btn-ghost"
                      title="Send Picture"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <ImageIcon size={17} />
                    </button>
                    <button
                      type="button"
                      className={`btn ${recording ? 'btn-primary' : 'btn-ghost'}`}
                      style={recording ? { background: '#ef4444' } : undefined}
                      title={recording ? 'Stop & Send Voice Recording' : 'Record Voice Message'}
                      onClick={toggleVoiceRecording}
                    >
                      {recording ? <Square size={16} /> : <Mic size={17} />}
                    </button>
                    <input
                      className="input-field"
                      placeholder={recording ? 'Recording voice message...' : 'Type a message...'}
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                    />
                    <button type="submit" className="btn btn-primary" style={{ padding: '10px 16px' }}>
                      <Send size={15} />
                    </button>
                  </form>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
