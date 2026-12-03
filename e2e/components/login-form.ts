import { test, type Locator, type Page } from '../fixtures';

// The login form at /login, for staff and customers alike.
export class LoginForm {
  readonly email: Locator;
  readonly password: Locator;
  readonly submit: Locator;

  constructor(page: Page) {
    this.email = page.getByLabel('Email');
    this.password = page.getByLabel('Password');
    this.submit = page.getByRole('button', { name: 'Log in' });
  }

  // Fills the form and sends it, as one step in the report; a failure inside points at the caller.
  // What the page shows next is the caller's to check.
  async logIn(account: { email: string; password: string }) {
    await test.step(`Log in as ${account.email}`, async () => {
      await this.email.fill(account.email);
      await this.password.fill(account.password);
      await this.submit.click();
    }, { box: true });
  }
}
