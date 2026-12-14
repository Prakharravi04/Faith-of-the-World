import React, { useEffect, useState } from 'react';
import type { ChatMessage, FriendRequest, UserProfile } from '../types';
import { MessageCircle, Send, UserPlus, Check, X, Users } from 'lucide-react';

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
  onSelectUser,
  onSendFriendRequest,
  onRespondRequest,
  incomingMessageSignal,
}) => {
  const [activeChatUser, setActiveChatUser] = useState<UserProfile | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [showFriendsList, setShowFriendsList] = useState(false);

  const pendingIncoming = friendRequests.filter(
    (fr) => fr.toUserId === currentUser.id && fr.status === 'pending'
  );

  const acceptedFriends = friendRequests
    .filter((fr) => fr.status === 'accepted')
    .map((fr) => (fr.fromUserId === currentUser.id ? fr.toUserId : fr.fromUserId));

  const friendUsers = users.filter((u) => acceptedFriends.includes(u.id));

  const getRelation = (otherId: string) => {
    const req = friendRequests.find(
      (fr) =>
        (fr.fromUserId === currentUser.id && fr.toUserId === otherId) ||
        (fr.fromUserId === otherId && fr.toUserId === currentUser.id)
    );
    return req;
  };

  useEffect(() => {
    if (!activeChatUser) return;
    fetch(`/api/messages/${currentUser.id}/${activeChatUser.id}`)
      .then((r) => r.json())
      .then((d) => setMessages(d.messages || []))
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

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeChatUser || !draft.trim()) return;
    const text = draft;
    setDraft('');
    const res = await fetch('/api/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fromUserId: currentUser.id,
        toUserId: activeChatUser.id,
        text,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      setMessages((prev) =>
        prev.some((m) => m.id === data.message.id) ? prev : [...prev, data.message]
      );
    }
  };

  return (
    <>
      {/* Top-right Friends Button & Pending Requests */}
      <div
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
          onClick={() => setShowFriendsList((s) => !s)}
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

        {showFriendsList && (
          <div className="glass-panel" style={{ width: 290, padding: 14 }}>
            <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>
              Friends & Requests
            </div>

            {pendingIncoming.length > 0 && (
              <div style={{ marginBottom: 10 }}>
                <div style={{ fontSize: 11, color: '#64748b', fontWeight: 600, marginBottom: 4 }}>
                  Incoming Requests
                </div>
                {pendingIncoming.map((fr) => {
                  const sender = users.find((u) => u.id === fr.fromUserId);
                  if (!sender) return null;
                  return (
                    <div
                      key={fr.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '6px 8px',
                        background: '#f8fafc',
                        borderRadius: 8,
                        marginBottom: 4,
                      }}
                    >
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 600 }}>{sender.username}</div>
                        <div style={{ fontSize: 11, color: '#64748b' }}>{sender.religion}</div>
                      </div>
                      <div style={{ display: 'flex', gap: 4 }}>
                        <button
                          className="btn btn-primary"
                          style={{ padding: '4px 8px' }}
                          onClick={() => onRespondRequest(fr.id, 'accepted')}
                        >
                          <Check size={13} />
                        </button>
                        <button
                          className="btn btn-ghost"
                          style={{ padding: '4px 8px' }}
                          onClick={() => onRespondRequest(fr.id, 'declined')}
                        >
                          <X size={13} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div style={{ fontSize: 11, color: '#64748b', fontWeight: 600, marginBottom: 4 }}>
              Your Friends ({friendUsers.length})
            </div>
            {friendUsers.length === 0 ? (
              <p style={{ fontSize: 12, color: '#64748b' }}>
                Click any 3D character on the grid to send a friend request!
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 200, overflowY: 'auto' }}>
                {friendUsers.map((fu) => (
                  <div
                    key={fu.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '6px 8px',
                      borderRadius: 8,
                      background: '#f8fafc',
                    }}
                  >
                    <div
                      style={{ cursor: 'pointer' }}
                      onClick={() => onSelectUser(fu)}
                    >
                      <div style={{ fontSize: 13, fontWeight: 600 }}>{fu.username}</div>
                      <div style={{ fontSize: 11, color: '#64748b' }}>{fu.religion}</div>
                    </div>
                    <button
                      className="btn btn-dark"
                      style={{ padding: '5px 10px', fontSize: 12 }}
                      onClick={() => setActiveChatUser(fu)}
                    >
                      <MessageCircle size={13} /> Chat
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Selected Character Card (Bottom-left) */}
      {selectedUser && selectedUser.id !== currentUser.id && (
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
                    <UserPlus size={14} /> Add Friend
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
                    Request Sent
                  </button>
                );
              }
              return (
                <button
                  className="btn btn-dark"
                  style={{ flex: 1 }}
                  onClick={() => setActiveChatUser(selectedUser)}
                >
                  <MessageCircle size={14} /> Message Friend
                </button>
              );
            })()}
          </div>
        </div>
      )}

      {/* Active Chat Drawer (Bottom-right) */}
      {activeChatUser && (
        <div
          className="glass-panel"
          style={{
            position: 'fixed',
            bottom: 20,
            right: 20,
            zIndex: 30,
            width: 320,
            height: 360,
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              padding: '12px 14px',
              borderBottom: '1px solid rgba(15,23,42,0.08)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              background: '#ffffff',
            }}
          >
            <div>
              <div style={{ fontSize: 14, fontWeight: 700 }}>{activeChatUser.username}</div>
              <div style={{ fontSize: 11, color: '#64748b' }}>
                {activeChatUser.religion} • {activeChatUser.city}
              </div>
            </div>
            <button className="btn btn-ghost" style={{ padding: 4 }} onClick={() => setActiveChatUser(null)}>
              <X size={15} />
            </button>
          </div>

          <div
            style={{
              flex: 1,
              padding: 12,
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            {messages.length === 0 && (
              <div style={{ fontSize: 12, color: '#94a3b8', textAlign: 'center', marginTop: 40 }}>
                Say Salam or Hello to {activeChatUser.username}!
              </div>
            )}
            {messages.map((m) => {
              const mine = m.fromUserId === currentUser.id;
              return (
                <div
                  key={m.id}
                  style={{
                    alignSelf: mine ? 'flex-end' : 'flex-start',
                    maxWidth: '78%',
                    padding: '8px 11px',
                    borderRadius: 12,
                    fontSize: 13,
                    background: mine ? '#059669' : '#e2e8f0',
                    color: mine ? '#ffffff' : '#0f172a',
                  }}
                >
                  {m.text}
                </div>
              );
            })}
          </div>

          <form
            onSubmit={sendMessage}
            style={{
              padding: 10,
              borderTop: '1px solid rgba(15,23,42,0.08)',
              display: 'flex',
              gap: 6,
              background: '#ffffff',
            }}
          >
            <input
              className="input-field"
              style={{ padding: '8px 10px', fontSize: 13 }}
              placeholder="Write a message..."
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
            />
            <button type="submit" className="btn btn-primary" style={{ padding: '8px 12px' }}>
              <Send size={14} />
            </button>
          </form>
        </div>
      )}
    </>
  );
};
