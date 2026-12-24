import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AuthService, ChatService, NotificationService } from '../core/services';
import { Messages } from './messages';

describe('Messages', () => {
  let component: Messages;
  let fixture: ComponentFixture<Messages>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Messages],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { queryParamMap: of(convertToParamMap({})) },
        },
        {
          provide: AuthService,
          useValue: {
            currentFirebaseUser: signal(null),
            currentUserProfile: signal(null),
            getCurrentUserId: () => null,
          },
        },
        {
          provide: ChatService,
          useValue: {
            conversations: signal([]),
            unreadConversationsCount: signal(0),
            listenToMessages: () => () => {},
            markConversationAsRead: async () => {},
            sendMessage: async () => {},
          },
        },
        {
          provide: NotificationService,
          useValue: { unreadCount: signal(0) },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Messages);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
