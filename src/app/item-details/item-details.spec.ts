import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import {
  AuthService,
  ChatService,
  ListingService,
  NotificationService,
  PurchaseService,
  UserService,
  WishlistService,
} from '../core/services';
import { ItemDetails } from './item-details';

describe('ItemDetails', () => {
  let component: ItemDetails;
  let fixture: ComponentFixture<ItemDetails>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ItemDetails],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { paramMap: of(convertToParamMap({ id: 'item-1' })) },
        },
        {
          provide: ListingService,
          useValue: {
            getListingById: async () => ({
              id: 'item-1',
              sellerId: 'seller-1',
              sellerName: 'Daniel Foster',
              sellerAvatar: '/images/profile.png',
              title: 'Mid-century lounge chair',
              description: 'Beautiful olive-green lounge chair.',
              price: 180,
              category: 'Furniture',
              condition: 'Excellent condition',
              location: 'Mission District, San Francisco',
              photoUrl: '/images/chair.png',
              status: 'Available',
              views: 4,
              saves: 1,
              createdAt: new Date(),
            }),
          },
        },
        {
          provide: UserService,
          useValue: { getUserProfile: async () => null },
        },
        {
          provide: WishlistService,
          useValue: { isWishlisted: async () => false, toggleWishlist: async () => true },
        },
        {
          provide: PurchaseService,
          useValue: { createBuyRequest: async () => 'p-1' },
        },
        {
          provide: ChatService,
          useValue: {
            unreadConversationsCount: signal(0),
            startOrGetConversation: async () => 'c-1',
          },
        },
        {
          provide: NotificationService,
          useValue: { unreadCount: signal(0) },
        },
        {
          provide: AuthService,
          useValue: {
            currentFirebaseUser: signal(null),
            currentUserProfile: signal(null),
            getCurrentUserId: () => null,
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ItemDetails);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create and load listing', () => {
    expect(component).toBeTruthy();
    expect(component.listing()?.title).toBe('Mid-century lounge chair');
  });
});
