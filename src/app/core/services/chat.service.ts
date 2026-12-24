import { Injectable, inject, signal, computed, effect } from '@angular/core';
import {
  collection,
  doc,
  setDoc,
  getDoc,
  getDocs,
  addDoc,
  updateDoc,
  query,
  where,
  or,
  onSnapshot,
  serverTimestamp,
  Unsubscribe
} from 'firebase/firestore';
import { db } from '../config/firebase.config';
import { ChatMessage, Conversation, Listing } from '../models';
import { AuthService } from './auth.service';
import { NotificationService } from './notification.service';

@Injectable({
  providedIn: 'root'
})
export class ChatService {
  private authService = inject(AuthService);
  private notificationService = inject(NotificationService);

  private readonly conversationsCollection = collection(db, 'conversations');
  private unsubscribeInbox: Unsubscribe | null = null;

  conversations = signal<Conversation[]>([]);
  unreadConversationsCount = computed(() => {
    const uid = this.authService.getCurrentUserId();
    if (!uid) return 0;
    return this.conversations().filter((c) => c.unreadBy === uid).length;
  });

  constructor() {
    effect(() => {
      const user = this.authService.currentFirebaseUser();
      if (user) {
        this.listenToInbox(user.uid);
      } else {
        this.stopInboxListener();
        this.conversations.set([]);
      }
    });
  }

  private listenToInbox(uid: string): void {
    this.stopInboxListener();

    const q = query(
      this.conversationsCollection,
      or(where('buyerId', '==', uid), where('sellerId', '==', uid))
    );

    this.unsubscribeInbox = onSnapshot(q, (snapshot) => {
      const threads: Conversation[] = snapshot.docs.map((docSnap) => ({
        id: docSnap.id,
        ...(docSnap.data() as Omit<Conversation, 'id'>)
      }));

      threads.sort((a, b) => {
        const timeA = (a.lastMessageAt as any)?.toMillis?.() ?? 0;
        const timeB = (b.lastMessageAt as any)?.toMillis?.() ?? 0;
        return timeB - timeA;
      });

      this.conversations.set(threads);
    });
  }

  private stopInboxListener(): void {
    if (this.unsubscribeInbox) {
      this.unsubscribeInbox();
      this.unsubscribeInbox = null;
    }
  }

  async startOrGetConversation(listing: Listing): Promise<string> {
    const buyer = this.authService.currentUserProfile();
    if (!buyer) {
      throw new Error('You must be logged in to message a seller.');
    }
    if (!listing.id) {
      throw new Error('Invalid listing ID.');
    }
    if (buyer.uid === listing.sellerId) {
      throw new Error('You cannot start a conversation with yourself.');
    }

    const conversationId = `${buyer.uid}_${listing.sellerId}_${listing.id}`;
    const convRef = doc(db, 'conversations', conversationId);
    const existing = await getDoc(convRef);

    if (!existing.exists()) {
      const newConversation: Omit<Conversation, 'id'> = {
        listingId: listing.id,
        listingTitle: listing.title,
        listingPhoto: listing.photoUrl,
        listingPrice: listing.price,
        listingStatus: listing.status,
        buyerId: buyer.uid,
        buyerName: buyer.name,
        buyerAvatar: buyer.avatarUrl,
        sellerId: listing.sellerId,
        sellerName: listing.sellerName,
        sellerAvatar: listing.sellerAvatar,
        lastMessage: '',
        lastMessageAt: serverTimestamp() as any,
        unreadBy: null
      };
      await setDoc(convRef, newConversation);
    }
    return conversationId;
  }
  listenToMessages(
    conversationId: string,
    onMessagesUpdate: (messages: ChatMessage[]) => void
  ): Unsubscribe {
    const messagesRef = collection(db, 'conversations', conversationId, 'messages');

    return onSnapshot(messagesRef, (snapshot) => {
      const msgs: ChatMessage[] = snapshot.docs.map((docSnap) => ({
        id: docSnap.id,
        ...(docSnap.data() as Omit<ChatMessage, 'id'>)
      }));
      msgs.sort((a, b) => {
        const timeA = (a.createdAt as any)?.toMillis?.() ?? 0;
        const timeB = (b.createdAt as any)?.toMillis?.() ?? 0;
        return timeA - timeB;
      });

      onMessagesUpdate(msgs);
    });
  }

  async sendMessage(conversationId: string, text: string): Promise<void> {
    const sender = this.authService.currentUserProfile();
    const trimmed = text.trim();

    if (!sender) {
      throw new Error('You must be logged in to send messages.');
    }
    if (!trimmed) {
      return;
    }

    const convRef = doc(db, 'conversations', conversationId);
    const convSnap = await getDoc(convRef);

    if (!convSnap.exists()) {
      throw new Error('Conversation not found.');
    }

    const conv = convSnap.data() as Conversation;
    const recipientId = sender.uid === conv.buyerId ? conv.sellerId : conv.buyerId;
    const messagesRef = collection(db, 'conversations', conversationId, 'messages');
    const newMessage: Omit<ChatMessage, 'id'> = {
      senderId: sender.uid,
      text: trimmed,
      isRead: false,
      createdAt: serverTimestamp() as any
    };
    await addDoc(messagesRef, newMessage);
    await updateDoc(convRef, {
      lastMessage: trimmed,
      lastMessageAt: serverTimestamp(),
      unreadBy: recipientId
    });
    await this.notificationService.createNotification({
      userId: recipientId,
      type: 'NEW_MESSAGE',
      title: `New message from ${sender.name}`,
      body: `"${trimmed}"`,
      referenceId: conversationId
    });
  }

  async markConversationAsRead(conversationId: string): Promise<void> {
    const currentUid = this.authService.getCurrentUserId();
    if (!currentUid) return;

    const convRef = doc(db, 'conversations', conversationId);
    const convSnap = await getDoc(convRef);

    if (convSnap.exists() && (convSnap.data() as Conversation).unreadBy === currentUid) {
      await updateDoc(convRef, { unreadBy: null });
    }

    const messagesRef = collection(db, 'conversations', conversationId, 'messages');
    const unreadQuery = query(messagesRef, where('isRead', '==', false));
    const unreadSnap = await getDocs(unreadQuery);

    for (const msgDoc of unreadSnap.docs) {
      const msg = msgDoc.data() as ChatMessage;
      if (msg.senderId !== currentUid) {
        await updateDoc(msgDoc.ref, { isRead: true });
      }
    }
  }
}