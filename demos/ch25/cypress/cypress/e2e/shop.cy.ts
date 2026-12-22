describe('Fernhill shop', () => {
  it('CY-01 cart total follows the quantity', () => {
    cy.addSpork();
    cy.intercept('PATCH', '/api/cart/items/*').as('save');
    cy.visit('/cart');
    cy.get('.cart-line-quantity input').type('{selectall}4');
    cy.wait('@save');
    cy.get('[data-testid="cart-total"]').should('have.text', '$57.00');
  });

  it('CY-02 a failed search can be tried again', () => {
    cy.intercept({ method: 'GET', url: '/api/products?*', times: 1 }, { statusCode: 500, body: {} }).as('search');
    cy.visit('/search?q=tent');
    cy.contains('Products could not be loaded.').should('be.visible');
    cy.contains('button', 'Try again').click();
    cy.get('.product-card').should('have.length.gt', 0);
  });

  it('CY-03 an email can be used once', () => {
    const email = `taken-${Date.now()}@example.com`;
    cy.signUp('First', email, 'correct-horse-battery');
    cy.contains('h1', 'Log in').should('not.exist');
    cy.location('pathname').should('not.eq', '/signup');
    cy.clearCookies();
    cy.signUp('Second', email, 'correct-horse-battery');
    cy.contains('An account with this email already exists.').should('be.visible');
  });

  it('CY-04 clearing the cart asks first', () => {
    cy.addSpork();
    cy.visit('/cart');
    cy.on('window:confirm', (text) => {
      expect(text).to.eq('Remove everything from your cart?');
      return true;
    });
    cy.contains('button', 'Clear cart').click();
    cy.contains('Your cart is empty.').should('be.visible');
  });
});
