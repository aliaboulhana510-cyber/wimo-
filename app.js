// Page principale - affichage des produits

document.addEventListener('DOMContentLoaded', () => {
  renderProducts();
  updateCartUI();
});

function renderProducts() {
  const grid = document.getElementById('productsGrid');
  if (!grid) return;

  grid.innerHTML = PRODUCTS.map(p => `
    <div class="product-card">
      ${p.badge ? `<span class="product-badge">${p.badge}</span>` : ''}
      <img src="${p.image}" alt="${p.name}" class="product-img" />
      <div class="product-info">
        <span class="product-category">${p.category}</span>
        <h3 class="product-name">${p.name}</h3>
        <p class="product-desc">${p.description}</p>
        <div class="product-footer">
          <span class="product-price">${p.price.toLocaleString()} DA</span>
          <button class="btn-add" onclick="addToCart(${p.id})">+ Ajouter</button>
        </div>
      </div>
    </div>
  `).join('');
}
