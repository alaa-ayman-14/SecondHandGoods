import { Injectable, inject, signal, computed, effect } from '@angular/core';
import {
  collection,
  doc,
  addDoc,
  updateDoc,
  query,
  where,
  onSnapshot,
  serverTimestamp,
  Unsubscribe
} from 'firebase/firestore';
import { db } from '../config/firebase.config';
import { AppNotification, NotificationType } from '../models';
import { AuthService } from './auth.service';

export interface CreateNotificationInput {
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  referenceId: string;
  purchaseId?: string;
}

@Injectable({
  providedIn: 'root'
})
export class NotificationService {
  private authService = inject(AuthService);
  private readonly notificationsCollection = collection(db, 'notifications');
  private unsubscribeListener: Unsubscribe | null = null;

  notifications = signal<AppNotification[]>([]);

  unreadCount = computed(() =>
    this.notifications().filter((n) => !n.isRead).length
  );

  constructor() {
    effect(() => {
      const user = this.authService.currentFirebaseUser();
      if (user) {
        this.listenToUserNotifications(user.uid);
      } else {
        this.stopListening();
        this.notifications.set([]);
      }
    });
  }

  private listenToUserNotifications(uid: string): void {
    this.stopListening();

    const q = query(this.notificationsCollection, where('userId', '==', uid));

    this.unsubscribeListener = onSnapshot(q, (snapshot) => {
      const items: AppNotification[] = snapshot.docs.map((docSnap) => ({
        id: docSnap.id,
        ...(docSnap.data() as Omit<AppNotification, 'id'>)
      }));

      items.sort((a, b) => {
        const timeA = (a.createdAt as any)?.toMillis?.() ?? 0;
        const timeB = (b.createdAt as any)?.toMillis?.() ?? 0;
        return timeB - timeA;
      });

      this.notifications.set(items);
    });
  }

  private stopListening(): void {
    if (this.unsubscribeListener) {
      this.unsubscribeListener();
      this.unsubscribeListener = null;
    }
  }

  async createNotification(input: CreateNotificationInput): Promise<string> {
    const newNotification: Omit<AppNotification, 'id'> = {
      userId: input.userId,
      type: input.type,
      title: input.title,
      body: input.body,
      referenceId: input.referenceId,
      ...(input.purchaseId ? { purchaseId: input.purchaseId, actionHandled: false } : {}),
      isRead: false,
      createdAt: serverTimestamp() as any
    };

    const docRef = await addDoc(this.notificationsCollection, newNotification);
    return docRef.id;
  }

  async markAsRead(notificationId: string): Promise<void> {
    const notifRef = doc(db, 'notifications', notificationId);
    await updateDoc(notifRef, { isRead: true });
  }

  async markActionHandled(notificationId: string): Promise<void> {
    const notifRef = doc(db, 'notifications', notificationId);
    await updateDoc(notifRef, {
      actionHandled: true,
      isRead: true
    });
  }
}