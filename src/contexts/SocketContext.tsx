import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAuth } from './AuthContext';
import { Message, Notification, CollaborationRequest } from '../shared/types';
import { api } from '../api/client';

interface TypingStatus {
  conversationId: string;
  userId: string;
  userName: string;
  isTyping: boolean;
}

interface SocketContextType {
  socket: Socket | null;
  isConnected: boolean;
  onlineUserIds: string[];
  isUserOnline: (userId: string) => boolean;
  activeConversationId: string | null;
  setActiveConversationId: (id: string | null) => void;
  typingMap: Record<string, string[]>; // conversationId -> array of typing user names
  sendMessage: (conversationId: string, content: string, attachments?: any[]) => void;
  startTyping: (conversationId: string) => void;
  stopTyping: (conversationId: string) => void;
  markConversationRead: (conversationId: string) => void;
  notifications: Notification[];
  unreadNotificationCount: number;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  onNewMessage: (callback: (msg: Message) => void) => () => void;
  onNewRequest: (callback: (req: CollaborationRequest) => void) => () => void;
}

const SocketContext = createContext<SocketContextType | undefined>(undefined);

export const SocketProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [onlineUserIds, setOnlineUserIds] = useState<string[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [typingMap, setTypingMap] = useState<Record<string, string[]>>({});
  const [notifications, setNotifications] = useState<Notification[]>([]);

  const messageListenersRef = useRef<Set<(msg: Message) => void>>(new Set());
  const requestListenersRef = useRef<Set<(req: CollaborationRequest) => void>>(new Set());

  // Fetch initial notifications
  const loadNotifications = async () => {
    if (!user) return;
    const res = await api.get<Notification[]>('/notifications');
    if (res.success && res.data) {
      setNotifications(res.data);
    }
  };

  useEffect(() => {
    if (user) {
      loadNotifications();
    } else {
      setNotifications([]);
      setOnlineUserIds([]);
    }
  }, [user?.id]);

  // Connect socket
  useEffect(() => {
    if (!user) {
      if (socket) {
        socket.disconnect();
        setSocket(null);
        setIsConnected(false);
      }
      return;
    }

    const token = api.getAccessToken();
    const newSocket = io(window.location.origin, {
      auth: {
        token,
        userId: user.id,
      },
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
    });

    newSocket.on('connect', () => {
      setIsConnected(true);
    });

    newSocket.on('disconnect', () => {
      setIsConnected(false);
    });

    newSocket.on('presence:list', (ids: string[]) => {
      setOnlineUserIds(ids);
    });

    newSocket.on('user:presence', ({ userId, status }: { userId: string; status: 'online' | 'offline' }) => {
      setOnlineUserIds((prev) => {
        if (status === 'online') {
          return prev.includes(userId) ? prev : [...prev, userId];
        } else {
          return prev.filter((id) => id !== userId);
        }
      });
    });

    newSocket.on('typing:status', ({ conversationId, userId, userName, isTyping }: TypingStatus) => {
      if (userId === user.id) return;
      setTypingMap((prev) => {
        const currentList = prev[conversationId] || [];
        if (isTyping) {
          if (!currentList.includes(userName)) {
            return { ...prev, [conversationId]: [...currentList, userName] };
          }
          return prev;
        } else {
          return { ...prev, [conversationId]: currentList.filter((name) => name !== userName) };
        }
      });
    });

    newSocket.on('message:new', (msg: Message) => {
      messageListenersRef.current.forEach((cb) => cb(msg));
    });

    newSocket.on('notification:new', (notif: Notification) => {
      setNotifications((prev) => [notif, ...prev]);
    });

    newSocket.on('request:new', (req: CollaborationRequest) => {
      requestListenersRef.current.forEach((cb) => cb(req));
    });

    newSocket.on('request:accepted', (req: CollaborationRequest) => {
      requestListenersRef.current.forEach((cb) => cb(req));
    });

    setSocket(newSocket);

    return () => {
      newSocket.disconnect();
    };
  }, [user?.id]);

  // Join/leave active conversation room
  useEffect(() => {
    if (!socket || !activeConversationId) return;
    socket.emit('conversation:join', activeConversationId);
    return () => {
      socket.emit('conversation:leave', activeConversationId);
    };
  }, [socket, activeConversationId]);

  const isUserOnline = (userId: string) => {
    return onlineUserIds.includes(userId);
  };

  const sendMessage = (conversationId: string, content: string, attachments?: any[]) => {
    if (!socket || !content.trim()) return;
    socket.emit('message:send', {
      conversationId,
      content,
      attachments,
    });
  };

  const startTyping = (conversationId: string) => {
    if (!socket) return;
    socket.emit('typing:start', { conversationId });
  };

  const stopTyping = (conversationId: string) => {
    if (!socket) return;
    socket.emit('typing:stop', { conversationId });
  };

  const markConversationRead = (conversationId: string) => {
    if (!socket) return;
    socket.emit('message:read', { conversationId });
  };

  const markNotificationRead = async (id: string) => {
    await api.patch(`/notifications/${id}/read`);
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  };

  const markAllNotificationsRead = async () => {
    await api.patch('/notifications/read-all');
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const onNewMessage = (callback: (msg: Message) => void) => {
    messageListenersRef.current.add(callback);
    return () => {
      messageListenersRef.current.delete(callback);
    };
  };

  const onNewRequest = (callback: (req: CollaborationRequest) => void) => {
    requestListenersRef.current.add(callback);
    return () => {
      requestListenersRef.current.delete(callback);
    };
  };

  const unreadNotificationCount = notifications.filter((n) => !n.read).length;

  return (
    <SocketContext.Provider
      value={{
        socket,
        isConnected,
        onlineUserIds,
        isUserOnline,
        activeConversationId,
        setActiveConversationId,
        typingMap,
        sendMessage,
        startTyping,
        stopTyping,
        markConversationRead,
        notifications,
        unreadNotificationCount,
        markNotificationRead,
        markAllNotificationsRead,
        onNewMessage,
        onNewRequest,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = () => {
  const context = useContext(SocketContext);
  if (!context) {
    throw new Error('useSocket must be used within a SocketProvider');
  }
  return context;
};
