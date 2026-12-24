import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () =>
      import('./login/login').then((m) => m.Login),
  },
  {
    path: 'register',
    loadComponent: () =>
      import('./register/register').then((m) => m.Register),
  },
  {
    path: 'home',
    loadComponent: () =>
      import('./home/home').then((m) => m.Home),
  },
  {
    path: 'item-details/:id',
    loadComponent: () =>
      import('./item-details/item-details').then((m) => m.ItemDetails),
  },
  {
    path: 'profile',
    loadComponent: () =>
      import('./profile/profile').then((m) => m.Profile),
  },
  {
    path: 'seller-profile/:id',
    loadComponent: () =>
      import('./profile/profile').then((m) => m.Profile),
  },
  {
    path: 'profile/:id',
    loadComponent: () =>
      import('./profile/profile').then((m) => m.Profile),
  },
  {
    path: 'messages',
    loadComponent: () =>
      import('./messages/messages').then((m) => m.Messages),
  },
  {
    path: 'edit-profile',
    loadComponent: () =>
      import('./edit-profile/edit-profile').then((m) => m.EditProfile),
  },
  {
    path: 'rate-feedback',
    loadComponent: () =>
      import('./rate-feedback/rate-feedback').then((m) => m.RateFeedback),
  },
  {
    path: 'create-listing',
    loadComponent: () =>
      import('./create-listing/create-listing').then((m) => m.CreateListing),
  },
  {
    path: 'edit-listing',
    loadComponent: () =>
      import('./edit-listing/edit-listing').then((m) => m.EditListing),
  },
  {
    path: 'dashboard',
    loadComponent: () =>
      import('./dashboard/dashboard').then((m) => m.Dashboard),
  },
  {
    path: 'my-listings',
    loadComponent: () =>
      import('./my-listings/my-listings').then((m) => m.MyListings),
  },
  {
    path: 'my-purchases',
    loadComponent: () =>
      import('./my-purchases/my-purchases').then((m) => m.MyPurchases),
  },
  {
    path: 'wishlist',
    loadComponent: () =>
      import('./wishlist/wishlist').then((m) => m.Wishlist),
  },
  {
    path: 'notifications',
    loadComponent: () =>
      import('./notifications/notifications').then((m) => m.Notifications),
  },
  {
    path: '',
    redirectTo: 'login',
    pathMatch: 'full',
  },
  {
    path: '**',
    loadComponent: () =>
      import('./not-found/not-found').then((m) => m.NotFound),
  },
];
