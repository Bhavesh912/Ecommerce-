const fs = require('fs');
const path = require('path');

class Database {
    constructor() {
        this.dataDir = path.join(__dirname, 'data');
        this.ensureDataDirectory();
        
        this.productsFile = path.join(this.dataDir, 'products.json');
        this.ordersFile = path.join(this.dataDir, 'orders.json');
        this.settingsFile = path.join(this.dataDir, 'settings.json');
        this.scrapingStatsFile = path.join(this.dataDir, 'scraping-stats.json');
        
        this.nextProductId = this.getNextId('products');
        this.nextOrderId = this.getNextId('orders');
    }
    
    ensureDataDirectory() {
        if (!fs.existsSync(this.dataDir)) {
            fs.mkdirSync(this.dataDir, { recursive: true });
        }
    }
    
    readJsonFile(filepath, defaultValue = []) {
        try {
            if (!fs.existsSync(filepath)) {
                this.writeJsonFile(filepath, defaultValue);
                return defaultValue;
            }
            const data = fs.readFileSync(filepath, 'utf8');
            return JSON.parse(data);
        } catch (error) {
            console.error(`Error reading ${filepath}:`, error);
            return defaultValue;
        }
    }
    
    writeJsonFile(filepath, data) {
        try {
            fs.writeFileSync(filepath, JSON.stringify(data, null, 2));
        } catch (error) {
            console.error(`Error writing ${filepath}:`, error);
            throw error;
        }
    }
    
    getNextId(type) {
        const items = this.readJsonFile(this[`${type}File`], []);
        return items.length > 0 ? Math.max(...items.map(item => item.id)) + 1 : 1;
    }
    
    // Product methods
    getProducts(filters = {}) {
        const products = this.readJsonFile(this.productsFile, []);
        let filtered = [...products];
        
        // Apply filters
        if (filters.category) {
            filtered = filtered.filter(p => p.category === filters.category);
        }
        
        if (filters.search) {
            const searchTerm = filters.search.toLowerCase();
            filtered = filtered.filter(p => 
                p.name.toLowerCase().includes(searchTerm) ||
                p.description.toLowerCase().includes(searchTerm) ||
                p.sku.toLowerCase().includes(searchTerm)
            );
        }
        
        if (filters.minPrice) {
            filtered = filtered.filter(p => p.price >= parseFloat(filters.minPrice));
        }
        
        if (filters.maxPrice) {
            filtered = filtered.filter(p => p.price <= parseFloat(filters.maxPrice));
        }
        
        if (filters.exclude) {
            filtered = filtered.filter(p => p.id != filters.exclude);
        }
        
        // Apply sorting
        if (filters.sortBy) {
            switch (filters.sortBy) {
                case 'price-low':
                    filtered.sort((a, b) => a.price - b.price);
                    break;
                case 'price-high':
                    filtered.sort((a, b) => b.price - a.price);
                    break;
                case 'rating':
                    filtered.sort((a, b) => (b.rating || 0) - (a.rating || 0));
                    break;
                case 'name':
                default:
                    filtered.sort((a, b) => a.name.localeCompare(b.name));
                    break;
            }
        }
        
        // Random selection for recommendations
        if (filters.random) {
            filtered = filtered.sort(() => Math.random() - 0.5);
        }
        
        return filtered;
    }
    
    getProduct(id) {
        const products = this.readJsonFile(this.productsFile, []);
        return products.find(p => p.id == id);
    }
    
    addProduct(productData) {
        const products = this.readJsonFile(this.productsFile, []);
        
        const product = {
            id: this.nextProductId++,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            ...productData
        };
        
        products.push(product);
        this.writeJsonFile(this.productsFile, products);
        
        return product;
    }
    
    updateProduct(id, updateData) {
        const products = this.readJsonFile(this.productsFile, []);
        const index = products.findIndex(p => p.id == id);
        
        if (index === -1) {
            throw new Error('Product not found');
        }
        
        products[index] = {
            ...products[index],
            ...updateData,
            updatedAt: new Date().toISOString()
        };
        
        this.writeJsonFile(this.productsFile, products);
        return products[index];
    }
    
    deleteProduct(id) {
        const products = this.readJsonFile(this.productsFile, []);
        const filtered = products.filter(p => p.id != id);
        
        if (filtered.length === products.length) {
            throw new Error('Product not found');
        }
        
        this.writeJsonFile(this.productsFile, filtered);
        return true;
    }
    
    // Order methods
    getOrders(filters = {}) {
        const orders = this.readJsonFile(this.ordersFile, []);
        let filtered = [...orders];
        
        if (filters.status) {
            filtered = filtered.filter(o => o.status === filters.status);
        }
        
        if (filters.customerId) {
            filtered = filtered.filter(o => o.customerId === filters.customerId);
        }
        
        // Sort by most recent first
        filtered.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        
        return filtered;
    }
    
    getOrder(id) {
        const orders = this.readJsonFile(this.ordersFile, []);
        return orders.find(o => o.id == id);
    }
    
    addOrder(orderData) {
        const orders = this.readJsonFile(this.ordersFile, []);
        
        const order = {
            id: this.nextOrderId++,
            status: 'pending',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            ...orderData
        };
        
        orders.push(order);
        this.writeJsonFile(this.ordersFile, orders);
        
        return order;
    }
    
    updateOrder(id, updateData) {
        const orders = this.readJsonFile(this.ordersFile, []);
        const index = orders.findIndex(o => o.id == id);
        
        if (index === -1) {
            throw new Error('Order not found');
        }
        
        orders[index] = {
            ...orders[index],
            ...updateData,
            updatedAt: new Date().toISOString()
        };
        
        this.writeJsonFile(this.ordersFile, orders);
        return orders[index];
    }
    
    // Settings methods
    getSettings() {
        return this.readJsonFile(this.settingsFile, {
            storeName: 'ShopHub',
            storeEmail: 'admin@shophub.com',
            currency: 'USD'
        });
    }
    
    saveSettings(settings) {
        this.writeJsonFile(this.settingsFile, settings);
        return settings;
    }
    
    // Scraping stats methods
    getScrapingStats() {
        return this.readJsonFile(this.scrapingStatsFile, {
            total: 0,
            successful: 0,
            failed: 0,
            lastRun: null
        });
    }
    
    updateScrapingStats(stats) {
        const currentStats = this.getScrapingStats();
        const updatedStats = {
            ...currentStats,
            ...stats,
            lastRun: new Date().toISOString()
        };
        this.writeJsonFile(this.scrapingStatsFile, updatedStats);
        return updatedStats;
    }
    
    // Backup and restore methods
    createBackup() {
        return {
            timestamp: new Date().toISOString(),
            products: this.readJsonFile(this.productsFile, []),
            orders: this.readJsonFile(this.ordersFile, []),
            settings: this.readJsonFile(this.settingsFile, {}),
            scrapingStats: this.readJsonFile(this.scrapingStatsFile, {})
        };
    }
    
    restoreBackup(backup) {
        if (backup.products) {
            this.writeJsonFile(this.productsFile, backup.products);
        }
        if (backup.orders) {
            this.writeJsonFile(this.ordersFile, backup.orders);
        }
        if (backup.settings) {
            this.writeJsonFile(this.settingsFile, backup.settings);
        }
        if (backup.scrapingStats) {
            this.writeJsonFile(this.scrapingStatsFile, backup.scrapingStats);
        }
    }
    
    reset() {
        this.writeJsonFile(this.productsFile, []);
        this.writeJsonFile(this.ordersFile, []);
        this.writeJsonFile(this.settingsFile, {
            storeName: 'ShopHub',
            storeEmail: 'admin@shophub.com',
            currency: 'USD'
        });
        this.writeJsonFile(this.scrapingStatsFile, {
            total: 0,
            successful: 0,
            failed: 0,
            lastRun: null
        });
        
        this.nextProductId = 1;
        this.nextOrderId = 1;
    }
    
    exportData() {
        const products = this.readJsonFile(this.productsFile, []);
        const orders = this.readJsonFile(this.ordersFile, []);
        
        let csv = 'Type,ID,Name,Price,Stock,Category,Status,Created\n';
        
        // Export products
        products.forEach(product => {
            csv += `Product,${product.id},"${product.name}",${product.price},${product.stock},${product.category},${product.status},${product.createdAt}\n`;
        });
        
        // Export orders
        orders.forEach(order => {
            csv += `Order,${order.id},"${order.customer.firstName} ${order.customer.lastName}",${order.total},,Order,${order.status},${order.createdAt}\n`;
        });
        
        return csv;
    }
}

module.exports = Database;
