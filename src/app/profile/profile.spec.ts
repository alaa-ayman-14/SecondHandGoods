import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import {
  AuthService,
  ChatService,
  ListingService,
  NotificationService,
  ReviewService,
  UserService,
} from '../core/services';
import { Profile } from './profile';

describe('Profile', () => {
  let component: Profile;
  let fixture: ComponentFixture<Profile>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Profile],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { paramMap: of(convertToParamMap({ id: 'seller-1' })) },
        },
        {
          provide: UserService,
          useValue: {
            getUserProfile: async () => ({
              uid: 'seller-1',
              name: 'Emma Wilson',
              email: 'emma@example.com',
              avatarUrl: '/images/profile.png',
              aboutMe: 'Design lover & thoughtful buyer.',
              joinedAt: new Date(2023, 2, 1),
              ratingAvg: 4.9,
              reviewsCount: 28,
              itemsSoldCount: 6,
              listingsCount: 10,
            }),
          },
        },
        {
          provide: ReviewService,
          useValue: { getReviewsForUser: async () => [] },
        },
        {
          provide: ListingService,
          useValue: { getListingsBySeller: async () => [] },
        },
        {
          provide: AuthService,
          useValue: {
            currentFirebaseUser: signal(null),
            currentUserProfile: signal(null),
            getCurrentUserId: () => null,
            logout: async () => { },
          },
        },
        {
          provide: NotificationService,
          useValue: { unreadCount: signal(0) },
        },
        {
          provide: ChatService,
          useValue: { unreadConversationsCount: signal(0) },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Profile);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create and display seller profile', () => {
    expect(component).toBeTruthy();
    expect(component.profile()?.name).toBe('Emma Wilson');
  });
});
