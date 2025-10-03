// Global variables
let currentProducts = [];
let currentCart = JSON.parse(localStorage.getItem('cart')) || [];
let currentFilters = {
    category: '',
    minPrice: '',
    maxPrice: '',
    search: '',
    sortBy: 'name'
};
let currentPage = 1;
let productsPerPage = 12;

// API Base URL
const API_BASE = '/api';

// Initialize the application
document.addEventListener('DOMContentLoaded', function() {
    updateCartCount();
    
    // Load products if on main page
    if (document.getElementById('productsContainer')) {
        loadProducts();
    }
    
    // Setup event listeners
    setupEventListeners();
});

// Setup event listeners
function setupEventListeners() {
    // Search form
    const searchForm = document.getElementById('searchForm');
    if (searchForm) {
        searchForm.addEventListener('submit', function(e) {
            e.preventDefault();
            const searchTerm = document.getElementById('searchInput').value;
            currentFilters.search = searchTerm;
            currentPage = 1;
            loadProducts();
        });
    }
    
    // Filter changes
    const categoryFilter = document.getElementById('categoryFilter');
    if (categoryFilter) {
        categoryFilter.addEventListener('change', function() {
            currentFilters.category = this.value;
            currentPage = 1;
            loadProducts();
        });
    }
    
    const sortBy = document.getElementById('sortBy');
    if (sortBy) {
        sortBy.addEventListener('change', function() {
            currentFilters.sortBy = this.value;
            loadProducts();
        });
    }
    
    // Price filters
    const minPrice = document.getElementById('minPrice');
    const maxPrice = document.getElementById('maxPrice');
    if (minPrice && maxPrice) {
        minPrice.addEventListener('input', debounce(() => {
            currentFilters.minPrice = minPrice.value;
            currentPage = 1;
            loadProducts();
        }, 500));
        
        maxPrice.addEventListener('input', debounce(() => {
            currentFilters.maxPrice = maxPrice.value;
            currentPage = 1;
            loadProducts();
        }, 500));
    }
    
    // Category menu items
    const categoryMenuItems = document.querySelectorAll('[data-category]');
    categoryMenuItems.forEach(item => {
        item.addEventListener('click', function(e) {
            e.preventDefault();
            const category = this.getAttribute('data-category');
            currentFilters.category = category;
            currentPage = 1;
            loadProducts();
            scrollToProducts();
        });
    });
    
    // Shipping method changes in checkout
    const shippingOptions = document.querySelectorAll('input[name="shipping"]');
    shippingOptions.forEach(option => {
        option.addEventListener('change', updateShippingCost);
    });
}

// Load products from API
async function loadProducts() {
    try {
        showLoading();
        
        const params = new URLSearchParams({
            page: currentPage,
            limit: productsPerPage,
            ...currentFilters
        });
        
        const response = await fetch(`${API_BASE}/products?${params}`);
        if (!response.ok) {
            throw new Error('Failed to load products');
        }
        
        const data = await response.json();
        currentProducts = data.products;
        
        displayProducts(data.products);
        updateProductCount(data.total);
        updatePagination(data.total, data.page, data.totalPages);
        hideLoading();
        
    } catch (error) {
        console.error('Error loading products:', error);
        showError('Failed to load products. Please try again.');
        hideLoading();
    }
}

// Display products in grid
function displayProducts(products) {
    const container = document.getElementById('productsContainer');
    const noProducts = document.getElementById('noProducts');
    
    if (!products || products.length === 0) {
        container.innerHTML = '';
        noProducts.classList.remove('d-none');
        return;
    }
    
    noProducts.classList.add('d-none');
    
    container.innerHTML = products.map(product => `
        <div class="col-lg-4 col-md-6 mb-4">
            <div class="card product-card h-100">
                <div class="position-relative overflow-hidden">
                    <img src="${product.image || '/api/placeholder/300/200'}" 
                         class="card-img-top product-image" 
                         alt="${product.name}"
                         onerror="this.src='/api/placeholder/300/200'">
                    ${product.discount > 0 ? `
                        <span class="badge bg-danger position-absolute top-0 end-0 m-2">
                            -${product.discount}%
                        </span>
                    ` : ''}
                </div>
                <div class="card-body d-flex flex-column">
                    <h5 class="card-title">${product.name}</h5>
                    <p class="card-text text-muted flex-grow-1">${truncateText(product.description, 100)}</p>
                    <div class="product-rating mb-2">
                        ${generateStars(product.rating)}
                        <small class="text-muted">(${product.reviews || 0} reviews)</small>
                    </div>
                    <div class="product-pricing mb-3">
                        <span class="product-price">$${product.price.toFixed(2)}</span>
                        ${product.originalPrice > product.price ? `
                            <small class="text-muted text-decoration-line-through ms-2">
                                $${product.originalPrice.toFixed(2)}
                            </small>
                        ` : ''}
                    </div>
                    <div class="mt-auto">
                        <div class="d-flex gap-2">
                            <button class="btn btn-primary flex-grow-1" onclick="addToCart(${product.id})">
                                <i class="fas fa-cart-plus me-1"></i>Add to Cart
                            </button>
                            <a href="product.html?id=${product.id}" class="btn btn-outline-primary">
                                <i class="fas fa-eye"></i>
                            </a>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `).join('');
}

// Load product details
async function loadProductDetails(productId) {
    try {
        showLoading();
        
        const response = await fetch(`${API_BASE}/products/${productId}`);
        if (!response.ok) {
            throw new Error('Product not found');
        }
        
        const product = await response.json();
        displayProductDetails(product);
        loadRelatedProducts(product.category, productId);
        hideLoading();
        
    } catch (error) {
        console.error('Error loading product:', error);
        showProductNotFound();
    }
}

// Display product details
function displayProductDetails(product) {
    document.getElementById('loadingSpinner').classList.add('d-none');
    document.getElementById('productDetails').classList.remove('d-none');
    
    // Update breadcrumb
    document.getElementById('breadcrumbCategory').textContent = product.category;
    document.getElementById('breadcrumbProduct').textContent = product.name;
    
    // Update product info
    document.getElementById('productName').textContent = product.name;
    document.getElementById('currentPrice').textContent = `$${product.price.toFixed(2)}`;
    document.getElementById('productDescription').textContent = product.description;
    document.getElementById('productSku').textContent = product.sku;
    document.getElementById('productCategory').textContent = product.category;
    
    // Update rating
    document.getElementById('productStars').innerHTML = generateStars(product.rating);
    document.getElementById('reviewCount').textContent = product.reviews || 0;
    
    // Update images
    const mainImage = document.getElementById('mainImage');
    mainImage.src = product.image || '/api/placeholder/400/400';
    mainImage.alt = product.name;
    
    // Update stock status
    const stockStatus = document.getElementById('stockStatus');
    if (product.stock > 0) {
        stockStatus.textContent = 'In Stock';
        stockStatus.className = 'badge bg-success';
    } else {
        stockStatus.textContent = 'Out of Stock';
        stockStatus.className = 'badge bg-danger';
    }
    
    // Show original price if different
    const originalPrice = document.getElementById('originalPrice');
    if (product.originalPrice && product.originalPrice > product.price) {
        originalPrice.textContent = `$${product.originalPrice.toFixed(2)}`;
        originalPrice.style.display = 'inline';
        
        const discount = Math.round((1 - product.price / product.originalPrice) * 100);
        const discountBadge = document.getElementById('discountBadge');
        discountBadge.textContent = `-${discount}%`;
        discountBadge.style.display = 'inline';
    }
    
    // Update features
    if (product.features && product.features.length > 0) {
        const featuresList = document.getElementById('featuresList');
        featuresList.innerHTML = product.features.map(feature => `<li>${feature}</li>`).join('');
    }
    
    // Update tabs content
    document.getElementById('fullDescription').innerHTML = product.fullDescription || product.description;
    
    if (product.specifications) {
        const specsTable = document.getElementById('specificationsTable');
        specsTable.innerHTML = Object.entries(product.specifications)
            .map(([key, value]) => `
                <tr>
                    <td><strong>${key}</strong></td>
                    <td>${value}</td>
                </tr>
            `).join('');
    }
    
    // Store product data for cart operations
    window.currentProductData = product;
}

// Load related products
async function loadRelatedProducts(category, excludeId) {
    try {
        const response = await fetch(`${API_BASE}/products?category=${category}&limit=4&exclude=${excludeId}`);
        const data = await response.json();
        
        const container = document.getElementById('relatedProducts');
        container.innerHTML = data.products.map(product => `
            <div class="col-md-3 mb-3">
                <div class="card">
                    <img src="${product.image || '/api/placeholder/200/200'}" 
                         class="card-img-top" 
                         alt="${product.name}" 
                         style="height: 150px; object-fit: cover;">
                    <div class="card-body p-3">
                        <h6 class="card-title">${truncateText(product.name, 50)}</h6>
                        <p class="card-text text-primary fw-bold">$${product.price.toFixed(2)}</p>
                        <a href="product.html?id=${product.id}" class="btn btn-outline-primary btn-sm w-100">
                            View Details
                        </a>
                    </div>
                </div>
            </div>
        `).join('');
    } catch (error) {
        console.error('Error loading related products:', error);
    }
}

// Shopping cart functions
function addToCart(productId, quantity = 1) {
    // If we're on product page, use current product data
    if (window.currentProductData && window.currentProductData.id == productId) {
        const product = window.currentProductData;
        const quantityInput = document.getElementById('quantityInput');
        const qty = quantityInput ? parseInt(quantityInput.value) : quantity;
        
        addProductToCart(product, qty);
        return;
    }
    
    // Find product in current products list
    const product = currentProducts.find(p => p.id == productId);
    if (product) {
        addProductToCart(product, quantity);
    } else {
        // Load product data from API
        fetch(`${API_BASE}/products/${productId}`)
            .then(response => response.json())
            .then(product => addProductToCart(product, quantity))
            .catch(error => {
                console.error('Error adding to cart:', error);
                showToast('Failed to add product to cart', 'error');
            });
    }
}

function addProductToCart(product, quantity) {
    const existingItem = currentCart.find(item => item.id == product.id);
    
    if (existingItem) {
        existingItem.quantity += quantity;
    } else {
        currentCart.push({
            id: product.id,
            name: product.name,
            price: product.price,
            image: product.image,
            sku: product.sku,
            category: product.category,
            quantity: quantity
        });
    }
    
    saveCart();
    updateCartCount();
    showToast(`${product.name} added to cart!`, 'success');
}

function removeFromCart(productId) {
    currentCart = currentCart.filter(item => item.id != productId);
    saveCart();
    updateCartCount();
    loadCart(); // Refresh cart display
    showToast('Item removed from cart', 'info');
}

function updateCartItemQuantity(productId, quantity) {
    const item = currentCart.find(item => item.id == productId);
    if (item) {
        if (quantity <= 0) {
            removeFromCart(productId);
        } else {
            item.quantity = quantity;
            saveCart();
            updateCartCount();
            loadCart(); // Refresh cart display
        }
    }
}

function clearCart() {
    if (confirm('Are you sure you want to clear your cart?')) {
        currentCart = [];
        saveCart();
        updateCartCount();
        loadCart();
        showToast('Cart cleared', 'info');
    }
}

function saveCart() {
    localStorage.setItem('cart', JSON.stringify(currentCart));
}

function updateCartCount() {
    const cartCount = document.getElementById('cartCount');
    if (cartCount) {
        const totalItems = currentCart.reduce((sum, item) => sum + item.quantity, 0);
        cartCount.textContent = totalItems;
    }
}

// Load and display cart
function loadCart() {
    const emptyCart = document.getElementById('emptyCart');
    const cartContent = document.getElementById('cartContent');
    
    if (currentCart.length === 0) {
        emptyCart.classList.remove('d-none');
        cartContent.classList.add('d-none');
        return;
    }
    
    emptyCart.classList.add('d-none');
    cartContent.classList.remove('d-none');
    
    const cartItems = document.getElementById('cartItems');
    const itemCount = document.getElementById('itemCount');
    
    itemCount.textContent = currentCart.length;
    
    cartItems.innerHTML = currentCart.map(item => `
        <div class="cart-item border-bottom p-3" data-product-id="${item.id}">
            <div class="row align-items-center">
                <div class="col-md-2">
                    <img src="${item.image || '/api/placeholder/80/80'}" 
                         alt="${item.name}" 
                         class="img-fluid rounded cart-item-image">
                </div>
                <div class="col-md-4">
                    <h6 class="mb-1">${item.name}</h6>
                    <small class="text-muted">SKU: ${item.sku}</small>
                    <div class="mt-1">
                        <span class="badge bg-secondary">${item.category}</span>
                    </div>
                </div>
                <div class="col-md-2">
                    <div class="input-group" style="width: 120px;">
                        <button class="btn btn-outline-secondary btn-sm" 
                                onclick="updateCartItemQuantity(${item.id}, ${item.quantity - 1})">-</button>
                        <input type="number" class="form-control form-control-sm text-center" 
                               value="${item.quantity}" min="1" 
                               onchange="updateCartItemQuantity(${item.id}, parseInt(this.value))">
                        <button class="btn btn-outline-secondary btn-sm" 
                                onclick="updateCartItemQuantity(${item.id}, ${item.quantity + 1})">+</button>
                    </div>
                </div>
                <div class="col-md-2 text-center">
                    <div class="fw-bold">$${item.price.toFixed(2)}</div>
                </div>
                <div class="col-md-2 text-center">
                    <div class="fw-bold text-primary">$${(item.price * item.quantity).toFixed(2)}</div>
                    <button class="btn btn-outline-danger btn-sm mt-2" 
                            onclick="removeFromCart(${item.id})">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </div>
        </div>
    `).join('');
    
    updateCartSummary();
}

// Update cart summary
function updateCartSummary() {
    const subtotal = currentCart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const shipping = subtotal > 50 ? 0 : 9.99; // Free shipping over $50
    const tax = subtotal * 0.08; // 8% tax
    const total = subtotal + shipping + tax;
    
    document.getElementById('subtotal').textContent = `$${subtotal.toFixed(2)}`;
    document.getElementById('shipping').textContent = shipping === 0 ? 'Free' : `$${shipping.toFixed(2)}`;
    document.getElementById('tax').textContent = `$${tax.toFixed(2)}`;
    document.getElementById('total').textContent = `$${total.toFixed(2)}`;
    
    // Update checkout summary if on checkout page
    if (document.getElementById('checkoutSubtotal')) {
        document.getElementById('checkoutSubtotal').textContent = `$${subtotal.toFixed(2)}`;
        document.getElementById('checkoutTax').textContent = `$${tax.toFixed(2)}`;
        document.getElementById('checkoutTotal').textContent = `$${total.toFixed(2)}`;
    }
}

// Load recommended products for cart page
async function loadRecommendedProducts() {
    try {
        const response = await fetch(`${API_BASE}/products?limit=3&random=true`);
        const data = await response.json();
        
        const container = document.getElementById('recommendedProducts');
        if (container && data.products) {
            container.innerHTML = data.products.map(product => `
                <div class="mb-3 p-2 border rounded">
                    <div class="row align-items-center">
                        <div class="col-4">
                            <img src="${product.image || '/api/placeholder/60/60'}" 
                                 alt="${product.name}" 
                                 class="img-fluid rounded">
                        </div>
                        <div class="col-8">
                            <h6 class="mb-1">${truncateText(product.name, 40)}</h6>
                            <div class="text-primary fw-bold">$${product.price.toFixed(2)}</div>
                            <button class="btn btn-outline-primary btn-sm mt-1" 
                                    onclick="addToCart(${product.id})">
                                <i class="fas fa-plus"></i> Add
                            </button>
                        </div>
                    </div>
                </div>
            `).join('');
        }
    } catch (error) {
        console.error('Error loading recommended products:', error);
    }
}

// Checkout functions
function proceedToCheckout() {
    if (currentCart.length === 0) {
        showToast('Your cart is empty', 'warning');
        return;
    }
    window.location.href = 'checkout.html';
}

function loadCheckoutData() {
    if (currentCart.length === 0) {
        window.location.href = 'cart.html';
        return;
    }
    
    const container = document.getElementById('checkoutItems');
    container.innerHTML = currentCart.map(item => `
        <div class="d-flex justify-content-between align-items-center mb-2">
            <div>
                <h6 class="mb-0">${truncateText(item.name, 30)}</h6>
                <small class="text-muted">Qty: ${item.quantity}</small>
            </div>
            <span class="fw-bold">$${(item.price * item.quantity).toFixed(2)}</span>
        </div>
    `).join('');
    
    updateCartSummary();
}

function updateShippingCost() {
    const selectedShipping = document.querySelector('input[name="shipping"]:checked');
    if (!selectedShipping) return;
    
    let shippingCost = 0;
    switch (selectedShipping.value) {
        case 'express':
            shippingCost = 9.99;
            break;
        case 'overnight':
            shippingCost = 19.99;
            break;
    }
    
    const subtotal = currentCart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const tax = subtotal * 0.08;
    const total = subtotal + shippingCost + tax;
    
    document.getElementById('checkoutShipping').textContent = shippingCost === 0 ? 'Free' : `$${shippingCost.toFixed(2)}`;
    document.getElementById('checkoutTotal').textContent = `$${total.toFixed(2)}`;
}

// Checkout step navigation
function nextStep() {
    const currentStepElement = document.querySelector('.checkout-step.active');
    const currentStepNumber = parseInt(currentStepElement.id.replace('step', ''));
    
    if (validateStep(currentStepNumber)) {
        showStep(currentStepNumber + 1);
    }
}

function previousStep() {
    const currentStepElement = document.querySelector('.checkout-step.active');
    const currentStepNumber = parseInt(currentStepElement.id.replace('step', ''));
    showStep(currentStepNumber - 1);
}

function showStep(stepNumber) {
    // Hide all steps
    document.querySelectorAll('.checkout-step').forEach(step => {
        step.classList.remove('active');
    });
    
    // Show current step
    document.getElementById(`step${stepNumber}`).classList.add('active');
    
    // Update progress
    document.querySelectorAll('.step').forEach((step, index) => {
        if (index < stepNumber - 1) {
            step.classList.add('completed');
        } else if (index === stepNumber - 1) {
            step.classList.add('active');
            step.classList.remove('completed');
        } else {
            step.classList.remove('active', 'completed');
        }
    });
    
    // Update navigation buttons
    const prevBtn = document.getElementById('prevBtn');
    const nextBtn = document.getElementById('nextBtn');
    const submitBtn = document.getElementById('submitBtn');
    
    prevBtn.style.display = stepNumber > 1 ? 'block' : 'none';
    nextBtn.style.display = stepNumber < 3 ? 'block' : 'none';
    submitBtn.style.display = stepNumber === 3 ? 'block' : 'none';
    
    if (stepNumber === 3) {
        displayOrderReview();
    }
}

function validateStep(stepNumber) {
    switch (stepNumber) {
        case 1:
            return validateShippingInfo();
        case 2:
            return validatePaymentInfo();
        default:
            return true;
    }
}

function validateShippingInfo() {
    const required = ['firstName', 'lastName', 'email', 'phone', 'address1', 'city', 'state', 'zipCode'];
    for (const field of required) {
        const element = document.getElementById(field);
        if (!element.value.trim()) {
            element.focus();
            showToast(`Please fill in ${field.replace(/([A-Z])/g, ' $1').toLowerCase()}`, 'error');
            return false;
        }
    }
    return true;
}

function validatePaymentInfo() {
    const paymentMethod = document.querySelector('input[name="paymentMethod"]:checked').value;
    
    if (paymentMethod === 'credit') {
        const required = ['cardNumber', 'cardName', 'expiryDate', 'cvv'];
        for (const field of required) {
            const element = document.getElementById(field);
            if (!element.value.trim()) {
                element.focus();
                showToast(`Please fill in ${field.replace(/([A-Z])/g, ' $1').toLowerCase()}`, 'error');
                return false;
            }
        }
    }
    
    return true;
}

function displayOrderReview() {
    const container = document.getElementById('orderReview');
    
    const shippingData = {
        firstName: document.getElementById('firstName').value,
        lastName: document.getElementById('lastName').value,
        email: document.getElementById('email').value,
        phone: document.getElementById('phone').value,
        address1: document.getElementById('address1').value,
        address2: document.getElementById('address2').value,
        city: document.getElementById('city').value,
        state: document.getElementById('state').value,
        zipCode: document.getElementById('zipCode').value
    };
    
    const shippingMethod = document.querySelector('input[name="shipping"]:checked');
    const paymentMethod = document.querySelector('input[name="paymentMethod"]:checked');
    
    container.innerHTML = `
        <div class="row">
            <div class="col-md-6">
                <h6>Shipping Address</h6>
                <p class="mb-1">${shippingData.firstName} ${shippingData.lastName}</p>
                <p class="mb-1">${shippingData.address1}</p>
                ${shippingData.address2 ? `<p class="mb-1">${shippingData.address2}</p>` : ''}
                <p class="mb-1">${shippingData.city}, ${shippingData.state} ${shippingData.zipCode}</p>
                <p class="mb-1">${shippingData.phone}</p>
                <p class="mb-3">${shippingData.email}</p>
                
                <h6>Shipping Method</h6>
                <p>${shippingMethod.nextElementSibling.textContent}</p>
            </div>
            <div class="col-md-6">
                <h6>Payment Method</h6>
                <p>${paymentMethod.nextElementSibling.textContent}</p>
                
                <h6>Order Items</h6>
                ${currentCart.map(item => `
                    <div class="d-flex justify-content-between mb-2">
                        <span>${item.name} × ${item.quantity}</span>
                        <span>$${(item.price * item.quantity).toFixed(2)}</span>
                    </div>
                `).join('')}
            </div>
        </div>
    `;
}

// Form submission
document.addEventListener('DOMContentLoaded', function() {
    const checkoutForm = document.getElementById('checkoutForm');
    if (checkoutForm) {
        checkoutForm.addEventListener('submit', function(e) {
            e.preventDefault();
            processOrder();
        });
    }
});

async function processOrder() {
    try {
        const orderData = collectOrderData();
        
        const response = await fetch(`${API_BASE}/orders`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(orderData)
        });
        
        if (!response.ok) {
            throw new Error('Failed to process order');
        }
        
        const result = await response.json();
        
        // Clear cart
        currentCart = [];
        saveCart();
        updateCartCount();
        
        // Show success message
        showToast('Order placed successfully!', 'success');
        
        // Redirect to order confirmation (you can create this page)
        setTimeout(() => {
            window.location.href = `index.html?order=${result.orderId}`;
        }, 2000);
        
    } catch (error) {
        console.error('Error processing order:', error);
        showToast('Failed to process order. Please try again.', 'error');
    }
}

function collectOrderData() {
    return {
        customer: {
            firstName: document.getElementById('firstName').value,
            lastName: document.getElementById('lastName').value,
            email: document.getElementById('email').value,
            phone: document.getElementById('phone').value
        },
        shipping: {
            address1: document.getElementById('address1').value,
            address2: document.getElementById('address2').value,
            city: document.getElementById('city').value,
            state: document.getElementById('state').value,
            zipCode: document.getElementById('zipCode').value,
            method: document.querySelector('input[name="shipping"]:checked').value
        },
        payment: {
            method: document.querySelector('input[name="paymentMethod"]:checked').value
        },
        items: currentCart,
        total: calculateOrderTotal()
    };
}

function calculateOrderTotal() {
    const subtotal = currentCart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const shippingCost = getShippingCost();
    const tax = subtotal * 0.08;
    return subtotal + shippingCost + tax;
}

function getShippingCost() {
    const selectedShipping = document.querySelector('input[name="shipping"]:checked');
    if (!selectedShipping) return 0;
    
    switch (selectedShipping.value) {
        case 'express': return 9.99;
        case 'overnight': return 19.99;
        default: return 0;
    }
}

// Product detail page functions
function changeQuantity(delta) {
    const input = document.getElementById('quantityInput');
    const currentValue = parseInt(input.value);
    const newValue = Math.max(1, currentValue + delta);
    input.value = newValue;
}

function buyNow() {
    const product = window.currentProductData;
    const quantity = parseInt(document.getElementById('quantityInput').value);
    
    if (product) {
        // Add to cart
        addProductToCart(product, quantity);
        // Redirect to checkout
        setTimeout(() => {
            window.location.href = 'checkout.html';
        }, 500);
    }
}

// Utility functions
function generateStars(rating) {
    const fullStars = Math.floor(rating);
    const hasHalfStar = rating % 1 !== 0;
    const emptyStars = 5 - fullStars - (hasHalfStar ? 1 : 0);
    
    let stars = '';
    for (let i = 0; i < fullStars; i++) {
        stars += '<i class="fas fa-star"></i>';
    }
    if (hasHalfStar) {
        stars += '<i class="fas fa-star-half-alt"></i>';
    }
    for (let i = 0; i < emptyStars; i++) {
        stars += '<i class="far fa-star"></i>';
    }
    
    return stars;
}

function truncateText(text, maxLength) {
    if (!text) return '';
    return text.length > maxLength ? text.substring(0, maxLength) + '...' : text;
}

function showLoading() {
    const loadingSpinner = document.getElementById('loadingSpinner');
    if (loadingSpinner) {
        loadingSpinner.classList.remove('d-none');
    }
}

function hideLoading() {
    const loadingSpinner = document.getElementById('loadingSpinner');
    if (loadingSpinner) {
        loadingSpinner.classList.add('d-none');
    }
}

function showError(message) {
    showToast(message, 'error');
}

function showProductNotFound() {
    document.getElementById('loadingSpinner').classList.add('d-none');
    document.getElementById('productNotFound').classList.remove('d-none');
}

function showToast(message, type = 'info') {
    // Create toast element
    const toast = document.createElement('div');
    toast.className = `alert alert-${type === 'error' ? 'danger' : type} alert-dismissible fade show position-fixed`;
    toast.style.cssText = 'top: 20px; right: 20px; z-index: 9999; min-width: 300px;';
    toast.innerHTML = `
        ${message}
        <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
    `;
    
    document.body.appendChild(toast);
    
    // Auto remove after 5 seconds
    setTimeout(() => {
        if (toast.parentNode) {
            toast.parentNode.removeChild(toast);
        }
    }, 5000);
}

function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

function scrollToProducts() {
    const productsSection = document.getElementById('productsSection');
    if (productsSection) {
        productsSection.scrollIntoView({ behavior: 'smooth' });
    }
}

function setView(viewType) {
    // Toggle between grid and list view
    const container = document.getElementById('productsContainer');
    const buttons = document.querySelectorAll('.btn-group button');
    
    buttons.forEach(btn => btn.classList.remove('active'));
    event.target.classList.add('active');
    
    if (viewType === 'list') {
        container.classList.add('list-view');
    } else {
        container.classList.remove('list-view');
    }
}

function applyFilters() {
    currentFilters.category = document.getElementById('categoryFilter').value;
    currentFilters.minPrice = document.getElementById('minPrice').value;
    currentFilters.maxPrice = document.getElementById('maxPrice').value;
    currentFilters.sortBy = document.getElementById('sortBy').value;
    currentPage = 1;
    loadProducts();
}

function clearFilters() {
    document.getElementById('categoryFilter').value = '';
    document.getElementById('minPrice').value = '';
    document.getElementById('maxPrice').value = '';
    document.getElementById('sortBy').value = 'name';
    document.getElementById('searchInput').value = '';
    
    currentFilters = {
        category: '',
        minPrice: '',
        maxPrice: '',
        search: '',
        sortBy: 'name'
    };
    currentPage = 1;
    loadProducts();
}

function updateProductCount(total) {
    const productCount = document.getElementById('productCount');
    if (productCount) {
        productCount.textContent = `${total} products found`;
    }
}

function updatePagination(total, currentPage, totalPages) {
    const pagination = document.getElementById('pagination');
    if (!pagination || totalPages <= 1) {
        pagination.innerHTML = '';
        return;
    }
    
    let paginationHtml = '';
    
    // Previous button
    if (currentPage > 1) {
        paginationHtml += `
            <li class="page-item">
                <a class="page-link" href="#" onclick="goToPage(${currentPage - 1})">Previous</a>
            </li>
        `;
    }
    
    // Page numbers
    const startPage = Math.max(1, currentPage - 2);
    const endPage = Math.min(totalPages, currentPage + 2);
    
    for (let i = startPage; i <= endPage; i++) {
        paginationHtml += `
            <li class="page-item ${i === currentPage ? 'active' : ''}">
                <a class="page-link" href="#" onclick="goToPage(${i})">${i}</a>
            </li>
        `;
    }
    
    // Next button
    if (currentPage < totalPages) {
        paginationHtml += `
            <li class="page-item">
                <a class="page-link" href="#" onclick="goToPage(${currentPage + 1})">Next</a>
            </li>
        `;
    }
    
    pagination.innerHTML = paginationHtml;
}

function goToPage(page) {
    currentPage = page;
    loadProducts();
    scrollToProducts();
}

function applyPromoCode() {
    const promoCode = document.getElementById('promoCode').value.trim();
    if (!promoCode) {
        showToast('Please enter a promo code', 'warning');
        return;
    }
    
    // Here you would typically validate the promo code with your backend
    // For now, we'll simulate a response
    const validCodes = {
        'SAVE10': 0.10,
        'WELCOME': 0.15,
        'FREESHIP': 'freeship'
    };
    
    if (validCodes[promoCode.toUpperCase()]) {
        showToast('Promo code applied successfully!', 'success');
        // Apply discount logic here
    } else {
        showToast('Invalid promo code', 'error');
    }
}
