import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { routes } from './app.routes';
import { Home } from './home/home';
import { ItemDetails } from './item-details/item-details';
import { Login } from './login/login';
import { Messages } from './messages/messages';
import { NotFound } from './not-found/not-found';
import { Profile } from './profile/profile';

describe('App Routes', () => {
  let router: Router;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter(routes)],
    });
    router = TestBed.inject(Router);
  });

  it('redirects empty path to /login', async () => {
    await router.navigateByUrl('/');
    expect(router.url).toBe('/login');
  });

  it('resolves /home, /item-details/:id, /profile, /seller-profile/:id, /messages, and ** to NotFound', async () => {
    const cases: Array<[string, unknown]> = [
      ['/login', Login],
      ['/home', Home],
      ['/item-details/abc123', ItemDetails],
      ['/profile', Profile],
      ['/seller-profile/user123', Profile],
      ['/messages', Messages],
      ['/non-existent-xyz', NotFound],
    ];

    for (const [url, expectedComponent] of cases) {
      await router.navigateByUrl(url);
      expect(router.url).toBe(url);

      let route = router.routerState.root;
      while (route.firstChild) {
        route = route.firstChild;
      }
      expect(route.component).toBe(expectedComponent);
    }
  });
});
