import { Server, Socket } from 'socket.io';
import { db } from '../db/store';
import { verifyAccessToken } from '../utils/auth';
import { Message, Notification } from '../../../src/shared/types';
import { imageAttachment } from '../../../src/shared/media';

// Map of userId -> Set of socket IDs
const onlineUsers = new Map<string, Set<string>>();

export function setupSockets(io: Server) {
  // Authentication middleware for socket connections (strict JWT verification only)
  io.use((socket: Socket, next) => {
    const authToken = socket.handshake.auth?.token;
    const queryToken = process.env.NODE_ENV === 'production' ? undefined : socket.handshake.query?.token;
    const token = authToken || queryToken;

    if (token && typeof token === 'string') {
      const payload = verifyAccessToken(token);
      if (payload) {
        const user = db.getUserById(payload.userId);
        if (user && user.status !== 'SUSPENDED') {
          socket.data.userId = user.id;
          socket.data.institutionId = user.institutionId || 'inst_rvce';
          return next();
        }
      }
    }

    return next(new Error('Socket authentication failed'));
  });

  io.on('connection', (socket: Socket) => {
    const userId = socket.data.userId as string;
    const institutionId = (socket.data.institutionId as string) || 'inst_rvce';
    if (!userId) {
      socket.disconnect();
      return;
    }

    // Add to personal & institution rooms
    socket.join(`user:${userId}`);
    socket.join(`institution:${institutionId}`);

    // Update presence
    let socketSet = onlineUsers.get(userId);
    if (!socketSet) {
      socketSet = new Set();
      onlineUsers.set(userId, socketSet);
    }
    socketSet.add(socket.id);

    // Broadcast user online only within the user's institution
    if (socketSet.size === 1) {
      db.updateUser(userId, { lastSeen: new Date().toISOString() });
      io.to(`institution:${institutionId}`).emit('user:presence', { userId, status: 'online' });
    }

    // Send current online user list scoped to the user's institution
    const activeUserIds = Array.from(onlineUsers.keys()).filter((id) => {
      const peer = db.getUserById(id);
      return peer && (peer.institutionId || 'inst_rvce') === institutionId;
    });
    socket.emit('presence:list', activeUserIds);

    // Join conversation rooms
    socket.on('conversation:join', (conversationId: string) => {
      const conv = db.getConversationById(conversationId);
      if (conv && conv.participants.includes(userId)) {
        socket.join(`conversation:${conversationId}`);
      }
    });

    socket.on('conversation:leave', (conversationId: string) => {
      socket.leave(`conversation:${conversationId}`);
    });

    // Typing indicators
    socket.on('typing:start', ({ conversationId }: { conversationId: string }) => {
      const conv = db.getConversationById(conversationId);
      if (conv && conv.participants.includes(userId)) {
        const user = db.getUserById(userId);
        socket.to(`conversation:${conversationId}`).emit('typing:status', {
          conversationId,
          userId,
          userName: user?.name || 'Someone',
          isTyping: true,
        });
      }
    });

    socket.on('typing:stop', ({ conversationId }: { conversationId: string }) => {
      socket.to(`conversation:${conversationId}`).emit('typing:status', {
        conversationId,
        userId,
        isTyping: false,
      });
    });

    // Send Message
    socket.on(
      'message:send',
      async ({
        conversationId,
        content,
        attachments,
      }: {
        conversationId: string;
        content: string;
        attachments?: any[];
      }) => {
        if (typeof content !== 'string' || content.length > 2000 || !content.trim()) return;
        if (attachments !== undefined && (
          !Array.isArray(attachments) || attachments.length > 1 ||
          attachments.some((attachment) => !attachment || typeof attachment.name !== 'string' ||
            attachment.name.length > 255 || typeof attachment.type !== 'string' ||
            !['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(attachment.type) ||
            typeof attachment.url !== 'string' || !attachment.url.startsWith('data:') ||
            !imageAttachment(attachment.url))
        )) {
          socket.emit('error', { message: 'Choose a supported photo smaller than 1.4 MB.' });
          return;
        }

        const sender = db.getUserById(userId);
        if (!sender || sender.status !== 'ACTIVE') {
          socket.emit('error', { message: 'Account is no longer active.' });
          socket.disconnect();
          return;
        }

        const conv = db.getConversationById(conversationId);
        if (!conv || !conv.participants.includes(userId)) {
          socket.emit('error', { message: 'Unauthorized conversation access' });
          return;
        }

        const now = new Date().toISOString();
        const newMsg: Message = {
          id: `msg_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
          conversationId,
          senderId: userId,
          content: content.trim(),
          attachments,
          deliveredAt: now,
          createdAt: now,
        };

        const savedMsg = db.createMessage(newMsg);

        // Emit message:new once per connected socket (Socket.IO deduplicates chained room targets)
        let messageTarget = io.to(`conversation:${conversationId}`);
        for (const pId of conv.participants) {
          messageTarget = messageTarget.to(`user:${pId}`);
        }
        messageTarget.emit('message:new', savedMsg);

        // Create and deliver persistent notifications to recipients' personal rooms
        conv.participants.forEach((pId) => {
          if (pId !== userId) {
            const notif: Notification = {
              id: `notif_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
              recipientId: pId,
              type: 'NEW_MESSAGE',
              title: `New message from ${sender?.name || 'Collaborator'}`,
              message: savedMsg.content.slice(0, 80),
              relatedUserId: userId,
              read: false,
              createdAt: now,
            };
            const savedNotif = db.createNotification(notif);
            io.to(`user:${pId}`).emit('notification:new', savedNotif);
          }
        });
      }
    );

    // Read receipt (only allow participants of the conversation)
    socket.on('message:read', ({ conversationId }: { conversationId: string }) => {
      if (typeof conversationId !== 'string' || !conversationId) return;
      const conv = db.getConversationById(conversationId);
      if (!conv || !conv.participants.includes(userId)) return;
      db.markMessagesRead(conversationId, userId);
      io.to(`conversation:${conversationId}`).emit('message:read_update', {
        conversationId,
        readerId: userId,
        readAt: new Date().toISOString(),
      });
    });

    // Disconnection
    socket.on('disconnect', () => {
      const userSockets = onlineUsers.get(userId);
      if (userSockets) {
        userSockets.delete(socket.id);
        if (userSockets.size === 0) {
          onlineUsers.delete(userId);
          const lastSeen = new Date().toISOString();
          db.updateUser(userId, { lastSeen });
          io.to(`institution:${institutionId}`).emit('user:presence', { userId, status: 'offline', lastSeen });
        }
      }
    });
  });

  return {
    emitNotification(recipientId: string, notification: Notification) {
      io.to(`user:${recipientId}`).emit('notification:new', notification);
    },
    sendNotificationToUser(recipientId: string, notification: Notification) {
      io.to(`user:${recipientId}`).emit('notification:new', notification);
    },
    sendToUser(recipientId: string, eventName: string, payload: any) {
      io.to(`user:${recipientId}`).emit(eventName, payload);
    },
    broadcastEvent(eventName: string, payload: any) {
      io.emit(eventName, payload);
    },
    emitRequestUpdate(recipientId: string, eventType: string, payload: any) {
      io.to(`user:${recipientId}`).emit(eventType, payload);
    },
    getOnlineUsers(): string[] {
      return Array.from(onlineUsers.keys());
    },
  };
}

export type SocketManager = ReturnType<typeof setupSockets>;
