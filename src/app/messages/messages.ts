import { DatePipe, DecimalPipe } from '@angular/common';
import {
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  OnDestroy,
  OnInit,
  signal,
  ViewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Unsubscribe } from 'firebase/firestore';
import { ChatMessage, Conversation } from '../core/models';
import { AuthService, ChatService } from '../core/services';
import { AccountLayout } from '../shared/account-layout/account-layout';

@Component({
  selector: 'app-messages',
  imports: [AccountLayout, FormsModule, RouterLink, DecimalPipe, DatePipe],
  templateUrl: './messages.html',
  styleUrl: './messages.scss',
})
export class Messages implements OnInit, OnDestroy {
  private authService = inject(AuthService);
  private chatService = inject(ChatService);
  private route = inject(ActivatedRoute);
  private destroyRef = inject(DestroyRef);

  @ViewChild('messagesContainer') private messagesContainer?: ElementRef<HTMLDivElement>;

  conversations = this.chatService.conversations;
  unreadCount = this.chatService.unreadConversationsCount;
  currentUser = this.authService.currentFirebaseUser;

  searchTerm = signal<string>('');
  selectedChatId = signal<string | null>(null);
  messages = signal<ChatMessage[]>([]);
  draftText = signal<string>('');
  sending = signal<boolean>(false);
  sendError = signal<string>('');
  mobileShowChat = signal<boolean>(false);

  private messageUnsubscribe: Unsubscribe | null = null;
  private activeSubscribedId: string | null = null;

  filteredConversations = computed(() => {
    const query = this.searchTerm().trim().toLowerCase();
    const list = this.conversations();
    if (!query) return list;

    return list.filter((conv) => {
      const otherName = this.getOtherParticipant(conv).name.toLowerCase();
      return (
        otherName.includes(query) ||
        conv.listingTitle.toLowerCase().includes(query) ||
        (conv.lastMessage || '').toLowerCase().includes(query)
      );
    });
  });

  activeConversation = computed(() => {
    const id = this.selectedChatId();
    if (!id) return null;
    return this.conversations().find((c) => c.id === id) ?? null;
  });

  constructor() {
    effect(() => {
      const threads = this.conversations();
      const currentId = this.selectedChatId();

      if (threads.length > 0 && !currentId) {
        const firstId = threads[0].id ?? null;
        if (firstId) {
          this.selectConversation(firstId, false);
        }
      }
    });
  }

  ngOnInit(): void {
    this.route.queryParamMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        const chatId = params.get('chatId');
        if (chatId) {
          this.selectConversation(chatId, true);
        }
      });
  }

  ngOnDestroy(): void {
    this.unsubscribeMessages();
  }

  selectConversation(conversationId: string, openOnMobile: boolean = true): void {
    if (!conversationId) return;

    this.selectedChatId.set(conversationId);
    this.sendError.set('');
    if (openOnMobile) {
      this.mobileShowChat.set(true);
    }

    if (this.activeSubscribedId === conversationId) {
      return;
    }

    this.unsubscribeMessages();
    this.activeSubscribedId = conversationId;
    this.messages.set([]);

    this.chatService.markConversationAsRead(conversationId).catch((err) => {
      console.error('Failed to mark conversation as read:', err);
    });

    this.messageUnsubscribe = this.chatService.listenToMessages(conversationId, (msgs) => {
      this.messages.set(msgs);
      this.scrollToBottom();

      const uid = this.authService.getCurrentUserId();
      const hasUnreadIncoming = msgs.some((m) => m.senderId !== uid && !m.isRead);
      if (hasUnreadIncoming) {
        this.chatService.markConversationAsRead(conversationId).catch(() => {});
      }
    });
  }

  backToInbox(): void {
    this.mobileShowChat.set(false);
  }

  async onSendMessage(): Promise<void> {
    const chatId = this.selectedChatId();
    const text = this.draftText().trim();
    if (!chatId || !text || this.sending()) return;

    this.sending.set(true);
    this.sendError.set('');
    this.draftText.set('');

    try {
      await this.chatService.sendMessage(chatId, text);
      this.scrollToBottom();
    } catch (err: any) {
      this.draftText.set(text);
      this.sendError.set(err?.message || 'Failed to send message.');
    } finally {
      this.sending.set(false);
    }
  }

  getOtherParticipant(conv: Conversation): { uid: string; name: string; avatar: string } {
    const currentUid = this.currentUser()?.uid ?? this.authService.getCurrentUserId();
    if (currentUid && conv.buyerId === currentUid) {
      return {
        uid: conv.sellerId,
        name: conv.sellerName,
        avatar: conv.sellerAvatar || '/images/profile.png',
      };
    }
    return {
      uid: conv.buyerId,
      name: conv.buyerName,
      avatar: conv.buyerAvatar || '/images/profile.png',
    };
  }

  isUnread(conv: Conversation): boolean {
    const uid = this.currentUser()?.uid ?? this.authService.getCurrentUserId();
    return Boolean(uid && conv.unreadBy === uid);
  }

  isMyMessage(msg: ChatMessage): boolean {
    const uid = this.currentUser()?.uid ?? this.authService.getCurrentUserId();
    return Boolean(uid && msg.senderId === uid);
  }

  shouldShowDateHeader(index: number): boolean {
    const list = this.messages();
    const current = this.toDate(list[index]?.createdAt);
    if (!current) return false;
    if (index === 0) return true;

    const prev = this.toDate(list[index - 1]?.createdAt);
    if (!prev) return true;

    return (
      current.getFullYear() !== prev.getFullYear() ||
      current.getMonth() !== prev.getMonth() ||
      current.getDate() !== prev.getDate()
    );
  }

  formatDayLabel(value: any): string {
    const date = this.toDate(value);
    if (!date) return 'Today';

    const now = new Date();
    const isToday =
      date.getFullYear() === now.getFullYear() &&
      date.getMonth() === now.getMonth() &&
      date.getDate() === now.getDate();

    if (isToday) return 'Today';

    return date.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
  }

  formatShortTime(value: any): string {
    const date = this.toDate(value);
    if (!date) return 'now';

    const diffMins = Math.floor((Date.now() - date.getTime()) / 60000);
    if (diffMins < 1) return 'now';
    if (diffMins < 60) return `${diffMins} min`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours} hr`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 7) return `${diffDays} d`;
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }

  toDate(value: any): Date | null {
    if (!value) return null;
    if (typeof value.toDate === 'function') return value.toDate();
    if (value instanceof Date) return value;
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  onAvatarError(event: Event): void {
    const img = event.target as HTMLImageElement;
    if (!img.src.endsWith('/images/profile.png')) {
      img.src = '/images/profile.png';
    }
  }

  onListingImageError(event: Event): void {
    const img = event.target as HTMLImageElement;
    if (!img.src.endsWith('/images/chair.png')) {
      img.src = '/images/chair.png';
    }
  }

  private unsubscribeMessages(): void {
    if (this.messageUnsubscribe) {
      this.messageUnsubscribe();
      this.messageUnsubscribe = null;
    }
    this.activeSubscribedId = null;
  }

  private scrollToBottom(): void {
    setTimeout(() => {
      const el = this.messagesContainer?.nativeElement;
      if (el) {
        el.scrollTop = el.scrollHeight;
      }
    }, 0);
  }
}
