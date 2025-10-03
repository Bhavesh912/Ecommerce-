// Admin Panel JavaScript Functions
let currentSection = 'dashboard';
let adminProducts = [];
let adminOrders = [];
let scrapingInProgress = false;

// Initialize admin panel
document.addEventListener('DOMContentLoaded', function() {
    loadDashboardData();
    setupAdminEventListeners();
});

// Setup event listeners for admin panel
function setupAdminEventListeners() {
    // Product search
    const productSearch = document.getElementById('productSearch');
    if (productSearch) {
        productSearch.addEventListener('input', debounce(filterProducts, 300));
    }
    
    // Category filter
    const categoryFilterAdmin = document.getElementById('categoryFilterAdmin');
    if (categoryFilterAdmin) {
        categoryFilterAdmin.addEventListener('change', filterProducts);
    }
    
    // Stock filter
    const stockFilter = document.getElementById('stockFilter');
    if (stockFilter) {
        stockFilter.addEventListener('change', filterProducts);
    }
    
    // Order search
    const orderSearch = document.getElementById('orderSearch');
    if (orderSearch) {
        orderSearch.addEventListener('input', debounce(filterOrders, 300));
    }
    
    // Status filter
    const statusFilter = document.getElementById('statusFilter');
    if (statusFilter) {
        statusFilter.addEventListener('change', filterOrders);
    }
    
    // Date filter
    const dateFilter = document.getElementById('dateFilter');
    if (dateFilter) {
        dateFilter.addEventListener('change', filterOrders);
    }
    
    // Scraper form
    const scraperForm = document.getElementById('scraperForm');
    if (scraperForm) {
        scraperForm.addEventListener('submit', handleScraperSubmit);
    }
    
    // Add product form
    const addProductForm = document.getElementById('addProductForm');
    if (addProductForm) {
        addProductForm.addEventListener('submit', handleAddProduct);
    }
    
    // Store settings form
    const storeSettingsForm = document.getElementById('storeSettingsForm');
    if (storeSettingsForm) {
        storeSettingsForm.addEventListener('submit', handleStoreSettings);
    }
}

// Show different admin sections
function showSection(sectionName) {
    // Hide all sections
    document.querySelectorAll('.admin-section').forEach(section => {
        section.classList.add('d-none');
    });
    
    // Remove active class from all nav links
    document.querySelectorAll('.nav-link').forEach(link => {
        link.classList.remove('active');
    });
    
    // Show selected section
    document.getElementById(sectionName).classList.remove('d-none');
    
    // Add active class to corresponding nav link
    const navLink = document.querySelector(`[onclick="showSection('${sectionName}')"]`);
    if (navLink) {
        navLink.classList.add('active');
    }
    
    currentSection = sectionName;
    
    // Load section-specific data
    switch (sectionName) {
        case 'dashboard':
            loadDashboardData();
            break;
        case 'products':
            loadProducts();
            break;
        case 'orders':
            loadOrders();
            break;
        case 'scraper':
            loadScrapingStats();
            break;
    }
}

// Load dashboard data
async function loadDashboardData() {
    try {
        const [productsResponse, ordersResponse] = await Promise.all([
            fetch('/api/products?limit=1000'),
            fetch('/api/orders')
        ]);
        
        const productsData = await productsResponse.json();
        const ordersData = await ordersResponse.json();
        
        // Update dashboard stats
        document.getElementById('totalProducts').textContent = productsData.total || 0;
        document.getElementById('totalOrders').textContent = ordersData.orders?.length || 0;
        
        const totalRevenue = ordersData.orders?.reduce((sum, order) => sum + (order.total || 0), 0) || 0;
        document.getElementById('totalRevenue').textContent = `$${totalRevenue.toFixed(2)}`;
        
        const lowStockProducts = productsData.products?.filter(p => p.stock < 10).length || 0;
        document.getElementById('lowStockProducts').textContent = lowStockProducts;
        
        // Load recent orders
        loadRecentOrders(ordersData.orders);
        
    } catch (error) {
        console.error('Error loading dashboard data:', error);
        showAdminToast('Failed to load dashboard data', 'error');
    }
}

// Load recent orders for dashboard
function loadRecentOrders(orders) {
    const recentOrders = orders?.slice(0, 5) || [];
    const tableBody = document.getElementById('recentOrdersTable');
    
    if (!tableBody) return;
    
    if (recentOrders.length === 0) {
        tableBody.innerHTML = '<tr><td colspan="5" class="text-center text-muted">No orders found</td></tr>';
        return;
    }
    
    tableBody.innerHTML = recentOrders.map(order => `
        <tr>
            <td>#${order.id}</td>
            <td>${order.customer.firstName} ${order.customer.lastName}</td>
            <td>$${order.total.toFixed(2)}</td>
            <td><span class="badge status-${order.status}">${order.status}</span></td>
            <td>${new Date(order.createdAt).toLocaleDateString()}</td>
        </tr>
    `).join('');
}

// Load products for admin
async function loadProducts() {
    try {
        const response = await fetch('/api/products?limit=1000');
        const data = await response.json();
        adminProducts = data.products || [];
        displayAdminProducts(adminProducts);
    } catch (error) {
        console.error('Error loading products:', error);
        showAdminToast('Failed to load products', 'error');
    }
}

// Display products in admin table
function displayAdminProducts(products) {
    const tableBody = document.getElementById('productsTable');
    if (!tableBody) return;
    
    if (products.length === 0) {
        tableBody.innerHTML = '<tr><td colspan="8" class="text-center text-muted">No products found</td></tr>';
        return;
    }
    
    tableBody.innerHTML = products.map(product => `
        <tr>
            <td>
                <img src="${product.image || '/api/placeholder/50/50'}" 
                     alt="${product.name}" 
                     class="product-image-small">
            </td>
            <td>
                <strong>${product.name}</strong>
                <br><small class="text-muted">${truncateText(product.description, 50)}</small>
            </td>
            <td>${product.sku}</td>
            <td><span class="badge bg-secondary">${product.category}</span></td>
            <td>$${product.price.toFixed(2)}</td>
            <td>
                <span class="badge ${product.stock > 10 ? 'bg-success' : product.stock > 0 ? 'bg-warning' : 'bg-danger'}">
                    ${product.stock}
                </span>
            </td>
            <td><span class="status-badge status-${product.status}">${product.status}</span></td>
            <td>
                <div class="btn-group btn-group-sm">
                    <button class="btn btn-outline-primary" onclick="editProduct(${product.id})">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="btn btn-outline-danger" onclick="deleteProduct(${product.id})">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </td>
        </tr>
    `).join('');
}

// Filter products
function filterProducts() {
    const searchTerm = document.getElementById('productSearch')?.value.toLowerCase() || '';
    const categoryFilter = document.getElementById('categoryFilterAdmin')?.value || '';
    const stockFilter = document.getElementById('stockFilter')?.value || '';
    
    let filtered = adminProducts.filter(product => {
        const matchesSearch = product.name.toLowerCase().includes(searchTerm) || 
                            product.sku.toLowerCase().includes(searchTerm);
        const matchesCategory = !categoryFilter || product.category === categoryFilter;
        
        let matchesStock = true;
        if (stockFilter === 'in-stock') {
            matchesStock = product.stock > 10;
        } else if (stockFilter === 'low-stock') {
            matchesStock = product.stock > 0 && product.stock <= 10;
        } else if (stockFilter === 'out-of-stock') {
            matchesStock = product.stock === 0;
        }
        
        return matchesSearch && matchesCategory && matchesStock;
    });
    
    displayAdminProducts(filtered);
}

// Load orders for admin
async function loadOrders() {
    try {
        const response = await fetch('/api/orders');
        const data = await response.json();
        adminOrders = data.orders || [];
        displayAdminOrders(adminOrders);
    } catch (error) {
        console.error('Error loading orders:', error);
        showAdminToast('Failed to load orders', 'error');
    }
}

// Display orders in admin table
function displayAdminOrders(orders) {
    const tableBody = document.getElementById('ordersTable');
    if (!tableBody) return;
    
    if (orders.length === 0) {
        tableBody.innerHTML = '<tr><td colspan="7" class="text-center text-muted">No orders found</td></tr>';
        return;
    }
    
    tableBody.innerHTML = orders.map(order => `
        <tr>
            <td>#${order.id}</td>
            <td>
                <strong>${order.customer.firstName} ${order.customer.lastName}</strong>
                <br><small class="text-muted">${order.customer.email}</small>
            </td>
            <td>${order.items?.length || 0} items</td>
            <td>$${order.total.toFixed(2)}</td>
            <td><span class="badge status-${order.status}">${order.status}</span></td>
            <td>${new Date(order.createdAt).toLocaleDateString()}</td>
            <td>
                <div class="btn-group btn-group-sm">
                    <button class="btn btn-outline-primary" onclick="viewOrder(${order.id})">
                        <i class="fas fa-eye"></i>
                    </button>
                    <select class="form-select form-select-sm" onchange="updateOrderStatus(${order.id}, this.value)">
                        <option value="pending" ${order.status === 'pending' ? 'selected' : ''}>Pending</option>
                        <option value="processing" ${order.status === 'processing' ? 'selected' : ''}>Processing</option>
                        <option value="shipped" ${order.status === 'shipped' ? 'selected' : ''}>Shipped</option>
                        <option value="delivered" ${order.status === 'delivered' ? 'selected' : ''}>Delivered</option>
                        <option value="cancelled" ${order.status === 'cancelled' ? 'selected' : ''}>Cancelled</option>
                    </select>
                </div>
            </td>
        </tr>
    `).join('');
}

// Filter orders
function filterOrders() {
    const searchTerm = document.getElementById('orderSearch')?.value.toLowerCase() || '';
    const statusFilter = document.getElementById('statusFilter')?.value || '';
    const dateFilter = document.getElementById('dateFilter')?.value || '';
    
    let filtered = adminOrders.filter(order => {
        const matchesSearch = order.id.toString().includes(searchTerm) ||
                            order.customer.firstName.toLowerCase().includes(searchTerm) ||
                            order.customer.lastName.toLowerCase().includes(searchTerm) ||
                            order.customer.email.toLowerCase().includes(searchTerm);
        
        const matchesStatus = !statusFilter || order.status === statusFilter;
        
        let matchesDate = true;
        if (dateFilter) {
            const orderDate = new Date(order.createdAt).toISOString().split('T')[0];
            matchesDate = orderDate === dateFilter;
        }
        
        return matchesSearch && matchesStatus && matchesDate;
    });
    
    displayAdminOrders(filtered);
}

// Show add product modal
function showAddProductModal() {
    const modal = new bootstrap.Modal(document.getElementById('addProductModal'));
    modal.show();
}

// Handle add product form submission
async function handleAddProduct(e) {
    e.preventDefault();
    
    const productData = {
        name: document.getElementById('productName').value,
        sku: document.getElementById('productSku').value,
        category: document.getElementById('productCategory').value,
        price: parseFloat(document.getElementById('productPrice').value),
        stock: parseInt(document.getElementById('productStock').value),
        status: document.getElementById('productStatus').value,
        description: document.getElementById('productDescription').value,
        image: document.getElementById('productImage').value
    };
    
    try {
        const response = await fetch('/api/products', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(productData)
        });
        
        if (!response.ok) {
            throw new Error('Failed to add product');
        }
        
        showAdminToast('Product added successfully!', 'success');
        
        // Close modal and reset form
        const modal = bootstrap.Modal.getInstance(document.getElementById('addProductModal'));
        modal.hide();
        document.getElementById('addProductForm').reset();
        
        // Reload products
        loadProducts();
        
    } catch (error) {
        console.error('Error adding product:', error);
        showAdminToast('Failed to add product', 'error');
    }
}

// Delete product
async function deleteProduct(productId) {
    if (!confirm('Are you sure you want to delete this product?')) {
        return;
    }
    
    try {
        const response = await fetch(`/api/products/${productId}`, {
            method: 'DELETE'
        });
        
        if (!response.ok) {
            throw new Error('Failed to delete product');
        }
        
        showAdminToast('Product deleted successfully!', 'success');
        loadProducts();
        
    } catch (error) {
        console.error('Error deleting product:', error);
        showAdminToast('Failed to delete product', 'error');
    }
}

// Update order status
async function updateOrderStatus(orderId, newStatus) {
    try {
        const response = await fetch(`/api/orders/${orderId}`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ status: newStatus })
        });
        
        if (!response.ok) {
            throw new Error('Failed to update order status');
        }
        
        showAdminToast('Order status updated successfully!', 'success');
        loadOrders();
        
    } catch (error) {
        console.error('Error updating order status:', error);
        showAdminToast('Failed to update order status', 'error');
    }
}

// Amazon scraper functions
async function handleScraperSubmit(e) {
    e.preventDefault();
    
    if (scrapingInProgress) {
        showAdminToast('Scraping is already in progress', 'warning');
        return;
    }
    
    const searchQuery = document.getElementById('searchQuery').value;
    const category = document.getElementById('scraperCategory').value;
    const productCount = parseInt(document.getElementById('productCount').value);
    
    if (!searchQuery.trim()) {
        showAdminToast('Please enter a search query', 'error');
        return;
    }
    
    startScraping(searchQuery, category, productCount);
}

// Start scraping process
async function startScraping(query, category, count) {
    scrapingInProgress = true;
    updateScrapingUI(true);
    
    try {
        const response = await fetch('/api/scraper/start', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                query,
                category,
                count
            })
        });
        
        if (!response.ok) {
            throw new Error('Failed to start scraping');
        }
        
        // Start polling for progress
        pollScrapingProgress();
        
    } catch (error) {
        console.error('Error starting scraper:', error);
        showAdminToast('Failed to start scraping', 'error');
        scrapingInProgress = false;
        updateScrapingUI(false);
    }
}

// Poll scraping progress
async function pollScrapingProgress() {
    try {
        const response = await fetch('/api/scraper/progress');
        const data = await response.json();
        
        updateScrapingProgress(data);
        
        if (data.status === 'completed' || data.status === 'failed') {
            scrapingInProgress = false;
            updateScrapingUI(false);
            loadScrapingStats();
            
            if (data.status === 'completed') {
                showAdminToast(`Scraping completed! ${data.successful} products imported.`, 'success');
                loadProducts(); // Refresh products list
            } else {
                showAdminToast('Scraping failed. Please try again.', 'error');
            }
        } else {
            // Continue polling
            setTimeout(pollScrapingProgress, 2000);
        }
        
    } catch (error) {
        console.error('Error checking scraping progress:', error);
        scrapingInProgress = false;
        updateScrapingUI(false);
    }
}

// Update scraping UI
function updateScrapingUI(isActive) {
    const progressBar = document.getElementById('scrapingProgress');
    const statusText = document.getElementById('scrapingStatus');
    const submitButton = document.querySelector('#scraperForm button[type="submit"]');
    
    if (isActive) {
        progressBar.style.width = '0%';
        statusText.textContent = 'Initializing scraper...';
        submitButton.disabled = true;
        submitButton.innerHTML = '<i class="fas fa-spinner fa-spin me-2"></i>Scraping...';
    } else {
        submitButton.disabled = false;
        submitButton.innerHTML = '<i class="fas fa-download me-2"></i>Start Scraping';
    }
}

// Update scraping progress
function updateScrapingProgress(data) {
    const progressBar = document.getElementById('scrapingProgress');
    const statusText = document.getElementById('scrapingStatus');
    const resultsDiv = document.getElementById('scrapingResults');
    
    const percentage = (data.processed / data.total) * 100;
    progressBar.style.width = `${percentage}%`;
    progressBar.setAttribute('aria-valuenow', percentage);
    
    statusText.textContent = `Processing ${data.processed} of ${data.total} products...`;
    
    if (data.results && data.results.length > 0) {
        resultsDiv.innerHTML = `
            <h6>Recent Results:</h6>
            ${data.results.slice(-5).map(result => `
                <div class="small mb-1">
                    <span class="badge ${result.success ? 'bg-success' : 'bg-danger'}">
                        ${result.success ? 'Success' : 'Failed'}
                    </span>
                    ${result.productName || result.error}
                </div>
            `).join('')}
        `;
    }
}

// Load scraping statistics
async function loadScrapingStats() {
    try {
        const response = await fetch('/api/scraper/stats');
        const stats = await response.json();
        
        document.getElementById('totalScraped').textContent = stats.total || 0;
        document.getElementById('successfulScrapes').textContent = stats.successful || 0;
        document.getElementById('failedScrapes').textContent = stats.failed || 0;
        document.getElementById('lastScrapeTime').textContent = stats.lastRun ? 
            new Date(stats.lastRun).toLocaleString() : 'Never';
            
    } catch (error) {
        console.error('Error loading scraping stats:', error);
    }
}

// Handle store settings
async function handleStoreSettings(e) {
    e.preventDefault();
    
    const settings = {
        storeName: document.getElementById('storeName').value,
        storeEmail: document.getElementById('storeEmail').value,
        currency: document.getElementById('currency').value
    };
    
    try {
        const response = await fetch('/api/settings', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(settings)
        });
        
        if (!response.ok) {
            throw new Error('Failed to save settings');
        }
        
        showAdminToast('Settings saved successfully!', 'success');
        
    } catch (error) {
        console.error('Error saving settings:', error);
        showAdminToast('Failed to save settings', 'error');
    }
}

// Database management functions
async function backupDatabase() {
    try {
        const response = await fetch('/api/admin/backup', {
            method: 'POST'
        });
        
        if (!response.ok) {
            throw new Error('Failed to create backup');
        }
        
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `backup-${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
        
        showAdminToast('Database backup created successfully!', 'success');
        
    } catch (error) {
        console.error('Error creating backup:', error);
        showAdminToast('Failed to create backup', 'error');
    }
}

async function clearCache() {
    try {
        const response = await fetch('/api/admin/clear-cache', {
            method: 'POST'
        });
        
        if (!response.ok) {
            throw new Error('Failed to clear cache');
        }
        
        showAdminToast('Cache cleared successfully!', 'success');
        
    } catch (error) {
        console.error('Error clearing cache:', error);
        showAdminToast('Failed to clear cache', 'error');
    }
}

async function resetDatabase() {
    if (!confirm('Are you sure you want to reset the database? This action cannot be undone!')) {
        return;
    }
    
    if (!confirm('This will delete ALL data including products, orders, and customers. Type "RESET" to confirm:')) {
        return;
    }
    
    try {
        const response = await fetch('/api/admin/reset', {
            method: 'POST'
        });
        
        if (!response.ok) {
            throw new Error('Failed to reset database');
        }
        
        showAdminToast('Database reset successfully!', 'success');
        loadDashboardData();
        
    } catch (error) {
        console.error('Error resetting database:', error);
        showAdminToast('Failed to reset database', 'error');
    }
}

async function exportData() {
    try {
        const response = await fetch('/api/admin/export');
        
        if (!response.ok) {
            throw new Error('Failed to export data');
        }
        
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `export-${new Date().toISOString().split('T')[0]}.csv`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
        
        showAdminToast('Data exported successfully!', 'success');
        
    } catch (error) {
        console.error('Error exporting data:', error);
        showAdminToast('Failed to export data', 'error');
    }
}

// Utility functions
function showAdminToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `alert alert-${type === 'error' ? 'danger' : type} alert-dismissible fade show position-fixed`;
    toast.style.cssText = 'top: 20px; right: 20px; z-index: 9999; min-width: 300px;';
    toast.innerHTML = `
        ${message}
        <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
    `;
    
    document.body.appendChild(toast);
    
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

function truncateText(text, maxLength) {
    if (!text) return '';
    return text.length > maxLength ? text.substring(0, maxLength) + '...' : text;
}

// Placeholder functions for features to be implemented
function editProduct(productId) {
    showAdminToast('Edit product feature coming soon!', 'info');
}

function viewOrder(orderId) {
    showAdminToast('View order details feature coming soon!', 'info');
}
