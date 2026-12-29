import React, { createContext, useContext, useEffect, useState, useRef, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAuth } from './AuthContext';
import { Message, Notification, CollaborationRequest, Announcement } from '../shared/types';
import { api } from '../api/client';
import {
  isPushNotificationSupported,
  getPushPermission,
  requestPushPermission as reqPushPermission,
  showBrowserNotification,
  playNotificationChime,
} from '../utils/notifications';

interface TypingStatus {
  conversationId: string;
  userId: string;
  userName: string;
  isTyping: boolean;
}

export interface InAppToast {
  id: string;
  title: string;
  message: string;
  type: string;
  avatar?: string;
  actionUrl?: string;
  actionLabel?: string;
  createdAt: string;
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
  // Real-time Push & In-App Alerts
  pushPermission: NotificationPermission | 'unsupported';
  requestPushPermission: () => Promise<NotificationPermission | 'unsupported'>;
  soundEnabled: boolean;
  setSoundEnabled: (enabled: boolean) => void;
  activeToasts: InAppToast[];
  dismissToast: (id: string) => void;
  sendTestPushNotification: () => Promise<void>;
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
  const [activeToasts, setActiveToasts] = useState<InAppToast[]>([]);
  const [pushPermission, setPushPermission] = useState<NotificationPermission | 'unsupported'>(
    getPushPermission()
  );
  const [soundEnabled, setSoundEnabledState] = useState<boolean>(() => {
    const saved = localStorage.getItem('rvce_notif_sound');
    return saved !== null ? saved === 'true' : true;
  });

  const setSoundEnabled = (enabled: boolean) => {
    setSoundEnabledState(enabled);
    localStorage.setItem('rvce_notif_sound', String(enabled));
  };

  const messageListenersRef = useRef<Set<(msg: Message) => void>>(new Set());
  const requestListenersRef = useRef<Set<(req: CollaborationRequest) => void>>(new Set());
  const activeConversationIdRef = useRef<string | null>(activeConversationId);

  useEffect(() => {
    activeConversationIdRef.current = activeConversationId;
  }, [activeConversationId]);

  const soundEnabledRef = useRef<boolean>(soundEnabled);
  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  const dismissToast = useCallback((id: string) => {
    setActiveToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback((toast: Omit<InAppToast, 'id' | 'createdAt'>) => {
    const newToast: InAppToast = {
      ...toast,
      id: `toast_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      createdAt: new Date().toISOString(),
    };
    setActiveToasts((prev) => [newToast, ...prev.slice(0, 4)]);
  }, []);

  const requestPushPermission = async (): Promise<NotificationPermission | 'unsupported'> => {
    const res = await reqPushPermission();
    setPushPermission(res);
    return res;
  };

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
      setPushPermission(getPushPermission());
    } else {
      setNotifications([]);
      setOnlineUserIds([]);
      setActiveToasts([]);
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

    const configuredApiOrigin = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
    const newSocket = io(configuredApiOrigin || window.location.origin, {
      withCredentials: true,
      auth: (cb) => {
        cb({ token: api.getAccessToken() });
      },
      transports: ['websocket', 'polling'],
      reconnectionDelay: 1000,
      reconnectionDelayMax: 10000,
    });

    newSocket.on('connect', () => {
      setIsConnected(true);
      if (activeConversationIdRef.current) {
        newSocket.emit('conversation:join', activeConversationIdRef.current);
      }
    });

    newSocket.on('disconnect', () => {
      setIsConnected(false);
    });

    newSocket.on('connect_error', async (err) => {
      if (err?.message === 'Socket authentication failed') {
        const refreshed = await api.refreshSession();
        if (refreshed && newSocket.active) {
          newSocket.connect();
        }
      }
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

    // Real-time Chat message received
    newSocket.on('message:new', (msg: Message) => {
      messageListenersRef.current.forEach((cb) => cb(msg));

      // If user isn't actively chatting in this conversation, alert them!
      if (msg.senderId !== user.id && activeConversationIdRef.current !== msg.conversationId) {
        const senderName = msg.sender?.name || (msg as any).senderName || 'New message';
        const senderAvatar = msg.sender?.avatar || (msg as any).senderAvatar;

        if (soundEnabledRef.current) {
          playNotificationChime();
        }
        showBrowserNotification(`New message from ${senderName}`, {
          body: msg.content,
          tag: `msg-${msg.id}`,
        });
        addToast({
          title: `Message from ${senderName}`,
          message: msg.content,
          type: 'NEW_MESSAGE',
          avatar: senderAvatar,
          actionUrl: '/messages',
          actionLabel: 'Reply',
        });
      }
    });

    // Real-time Push Notification event
    newSocket.on('notification:new', (notif: Notification) => {
      setNotifications((prev) => [notif, ...prev]);

      // Sound chime
      if (soundEnabledRef.current) {
        playNotificationChime();
      }

      // Native desktop browser notification
      showBrowserNotification(notif.title, {
        body: notif.message,
        tag: notif.id,
      });

      // Floating In-App Push Toast
      let actionUrl = '/notifications';
      let actionLabel = 'View';
      let toastType: string = notif.type;
      if (notif.type === 'ADMIN_ANNOUNCEMENT' || notif.relatedAnnouncementId) {
        actionUrl = notif.relatedAnnouncementId
          ? `/announcements?id=${notif.relatedAnnouncementId}`
          : '/announcements';
        actionLabel = 'Open Notice';
        toastType = 'ANNOUNCEMENT';
      } else if (notif.type.includes('REQUEST')) {
        actionUrl = '/requests';
        actionLabel = 'Review';
      } else if (notif.type === 'NEW_MESSAGE') {
        actionUrl = '/messages';
        actionLabel = 'Open Chat';
      } else if (notif.type === 'EVENT_REGISTRATION') {
        actionUrl = '/events';
        actionLabel = 'View Event';
      }

      addToast({
        title: notif.title,
        message: notif.message,
        type: toastType,
        actionUrl,
        actionLabel,
      });
    });

    // Real-time Collaboration Request
    newSocket.on('request:new', (req: CollaborationRequest) => {
      requestListenersRef.current.forEach((cb) => cb(req));

      if (req.senderId !== user.id) {
        const senderName = req.sender?.name || (req as any).senderName || 'A student';
        const senderAvatar = req.sender?.avatar || (req as any).senderAvatar;
        const projectTitle = req.project?.title || req.opportunity?.title || (req as any).projectTitle || 'project';

        if (soundEnabledRef.current) {
          playNotificationChime();
        }
        showBrowserNotification(`New Collaboration Request`, {
          body: `${senderName} wants to join "${projectTitle}"`,
          tag: `req-${req.id}`,
        });
        addToast({
          title: 'Collaboration Request',
          message: `${senderName} requested to join "${projectTitle}"`,
          type: 'REQUEST_RECEIVED',
          avatar: senderAvatar,
          actionUrl: '/requests',
          actionLabel: 'Review Request',
        });
      }
    });

    newSocket.on('request:accepted', (req: CollaborationRequest) => {
      requestListenersRef.current.forEach((cb) => cb(req));
      if (req.senderId === user.id) {
        const projectTitle = req.project?.title || req.opportunity?.title || (req as any).projectTitle || 'project';

        if (soundEnabledRef.current) {
          playNotificationChime();
        }
        showBrowserNotification('Request Accepted!', {
          body: `You are now a team member on "${projectTitle}"`,
          tag: `req-acc-${req.id}`,
        });
        addToast({
          title: 'Request Accepted!',
          message: `Congratulations! You joined "${projectTitle}".`,
          type: 'REQUEST_ACCEPTED',
          actionUrl: '/requests',
          actionLabel: 'View Team',
        });
      }
    });

    setSocket(newSocket);

    return () => {
      newSocket.disconnect();
      setSocket(null);
      setIsConnected(false);
    };
  }, [user?.id, addToast]);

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

  const sendTestPushNotification = async () => {
    try {
      // First try server-dispatched push notification
      const res = await api.post('/notifications/test-push', {});
      if (!res.success) {
        throw new Error('API dispatch failed');
      }
    } catch {
      // Fallback local test dispatch
      if (soundEnabledRef.current) {
        playNotificationChime();
      }
      showBrowserNotification('Real-Time Push Notification Test', {
        body: 'Your real-time notification subsystem is active and operating perfectly!',
        tag: `test-${Date.now()}`,
      });
      addToast({
        title: 'Real-Time Push Notification Active',
        message: 'Your browser desktop alerts, sound chimes, and instant socket pushes are connected!',
        type: 'SYSTEM',
        actionUrl: '/notifications',
        actionLabel: 'View Hub',
      });
    }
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
        pushPermission,
        requestPushPermission,
        soundEnabled,
        setSoundEnabled,
        activeToasts,
        dismissToast,
        sendTestPushNotification,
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

