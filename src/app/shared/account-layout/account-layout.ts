import { Component, computed, DestroyRef, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter } from 'rxjs';
import { AuthService, ChatService, NotificationService } from '../../core/services';
import { SearchStateService } from '../search-state.service';

@Component({
  selector: 'app-account-layout',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './account-layout.html',
  styleUrl: './account-layout.scss',
})
export class AccountLayout {
  private authService = inject(AuthService);
  private notificationService = inject(NotificationService);
  private chatService = inject(ChatService);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);
  protected searchState = inject(SearchStateService);

  showSidebar = input<boolean>(true);

  private currentUrl = signal<string>(this.router.url || '');

  isHomeRoute = computed(() => {
    const path = this.currentUrl().split('?')[0].split('#')[0];
    return path === '/home';
  });

  userAvatar = computed(
    () => this.authService.currentUserProfile()?.avatarUrl || '/images/profile.png'
  );
  unreadNotifications = this.notificationService.unreadCount;
  unreadMessages = this.chatService.unreadConversationsCount;

  constructor() {
    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((event) => {
        this.currentUrl.set(event.urlAfterRedirects || event.url);
      });
  }

  onSearchInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.searchState.setQuery(value);
  }

  onAvatarError(event: Event): void {
    const img = event.target as HTMLImageElement;
    if (!img.src.endsWith('/images/profile.png')) {
      img.src = '/images/profile.png';
    }
  }
}
