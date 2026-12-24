import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Listing } from '../core/models';
import { AuthService, ChatService, ListingService, NotificationService, WishlistService } from '../core/services';
import { Home } from './home';

describe('Home', () => {
  let component: Home;
  let fixture: ComponentFixture<Home>;

  const sampleListings: Listing[] = [
    {
      id: '1',
      sellerId: 's1',
      sellerName: 'Daniel Foster',
      sellerAvatar: '',
      title: 'Mid-century lounge chair',
      description: 'Olive green chair',
      price: 180,
      category: 'Furniture',
      condition: 'Like new',
      location: 'Mission District',
      photoUrl: '/images/chair.png',
      status: 'Available',
      views: 10,
      saves: 2,
      createdAt: new Date(),
    },
    {
      id: '2',
      sellerId: 's2',
      sellerName: 'Maya',
      sellerAvatar: '',
      title: 'Fujifilm X-T30 II',
      description: 'Mirrorless camera',
      price: 650,
      category: 'Electronics',
      condition: 'Like new',
      location: 'Hayes Valley',
      photoUrl: '/images/chair.png',
      status: 'Available',
      views: 5,
      saves: 1,
      createdAt: new Date(),
    },
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Home],
      providers: [
        provideRouter([]),
        {
          provide: ListingService,
          useValue: { getAvailableListings: async () => sampleListings },
        },
        {
          provide: WishlistService,
          useValue: {
            getUserWishlist: async () => [],
            toggleWishlist: async () => true,
          },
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
          provide: NotificationService,
          useValue: { unreadCount: signal(0) },
        },
        {
          provide: ChatService,
          useValue: { unreadConversationsCount: signal(0) },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Home);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create and filter listings by category', () => {
    expect(component).toBeTruthy();
    expect(component.filteredListings().length).toBe(2);

    component.selectCategory('Electronics');
    expect(component.filteredListings().length).toBe(1);
    expect(component.filteredListings()[0].title).toBe('Fujifilm X-T30 II');
  });
});
