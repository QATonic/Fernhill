declare global {
  namespace Cypress {
    interface Chainable {
      signUp(name: string, email: string, password: string): Chainable<void>;
      addSpork(): Chainable<void>;
    }
  }
}

Cypress.Commands.add('signUp', (name, email, password) => {
  cy.visit('/signup');
  cy.contains('label', 'Name').parent().find('input').type(name);
  cy.get('main input[type="email"]').type(email);
  cy.get('main input[type="password"]').type(password);
  cy.contains('main button', 'Create account').click();
});

Cypress.Commands.add('addSpork', () => {
  cy.intercept('POST', '/api/cart/items').as('add');
  cy.visit('/products/folding-spork');
  cy.contains('main button', 'Add to cart').click();
  cy.wait('@add').its('response.statusCode').should('eq', 201);
});

export {};
