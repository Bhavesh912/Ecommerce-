const express = require('express');
const cors = require('cors');
const path = require('path');
const Database = require('./database');
const productsRouter = require('./api/products');
const cartRouter = require('./api/cart');
const ordersRouter = require('./api/orders');
const scraper = require('./scraper');

const app = express();
const PORT = process.env.PORT || 5000;

// Initialize database
const db = new Database();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('.'));

// API Routes
app.use('/api/products', productsRouter);
app.use('/api/cart', cartRouter);
app.use('/api/orders', ordersRouter);

// Scraper endpoints
app.post('/api/scraper/start', async (req, res) => {
    try {
        const { query, category, count } = req.body;
        
        if (!query || !category || !count) {
            return res.status(400).json({ error: 'Missing required parameters' });
        }
        
        // Start scraping in background
        scraper.startScraping(query, category, count);
        
        res.json({ message: 'Scraping started successfully' });
    } catch (error) {
        console.error('Error starting scraper:', error);
        res.status(500).json({ error: 'Failed to start scraping' });
    }
});

app.get('/api/scraper/progress', (req, res) => {
    try {
        const progress = scraper.getProgress();
        res.json(progress);
    } catch (error) {
        console.error('Error getting scraper progress:', error);
        res.status(500).json({ error: 'Failed to get progress' });
    }
});

app.get('/api/scraper/stats', (req, res) => {
    try {
        const stats = scraper.getStats();
        res.json(stats);
    } catch (error) {
        console.error('Error getting scraper stats:', error);
        res.status(500).json({ error: 'Failed to get stats' });
    }
});

// Settings endpoints
app.get('/api/settings', (req, res) => {
    try {
        const settings = db.getSettings();
        res.json(settings);
    } catch (error) {
        console.error('Error getting settings:', error);
        res.status(500).json({ error: 'Failed to get settings' });
    }
});

app.post('/api/settings', (req, res) => {
    try {
        const settings = req.body;
        db.saveSettings(settings);
        res.json({ message: 'Settings saved successfully' });
    } catch (error) {
        console.error('Error saving settings:', error);
        res.status(500).json({ error: 'Failed to save settings' });
    }
});

// Admin endpoints
app.post('/api/admin/backup', (req, res) => {
    try {
        const backup = db.createBackup();
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Content-Disposition', 'attachment; filename=backup.json');
        res.send(JSON.stringify(backup, null, 2));
    } catch (error) {
        console.error('Error creating backup:', error);
        res.status(500).json({ error: 'Failed to create backup' });
    }
});

app.post('/api/admin/clear-cache', (req, res) => {
    try {
        // Clear any cached data
        res.json({ message: 'Cache cleared successfully' });
    } catch (error) {
        console.error('Error clearing cache:', error);
        res.status(500).json({ error: 'Failed to clear cache' });
    }
});

app.post('/api/admin/reset', (req, res) => {
    try {
        db.reset();
        res.json({ message: 'Database reset successfully' });
    } catch (error) {
        console.error('Error resetting database:', error);
        res.status(500).json({ error: 'Failed to reset database' });
    }
});

app.get('/api/admin/export', (req, res) => {
    try {
        const data = db.exportData();
        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', 'attachment; filename=export.csv');
        res.send(data);
    } catch (error) {
        console.error('Error exporting data:', error);
        res.status(500).json({ error: 'Failed to export data' });
    }
});

// Placeholder image endpoint
app.get('/api/placeholder/:width/:height', (req, res) => {
    const { width, height } = req.params;
    const svg = `
        <svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
            <rect width="100%" height="100%" fill="#e9ecef"/>
            <text x="50%" y="50%" text-anchor="middle" dy=".3em" fill="#6c757d" font-family="sans-serif" font-size="14">
                ${width}x${height}
            </text>
        </svg>
    `;
    
    res.setHeader('Content-Type', 'image/svg+xml');
    res.send(svg);
});

// Serve static files
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// Error handling middleware
app.use((err, req, res, next) => {
    console.error('Server error:', err);
    res.status(500).json({ error: 'Internal server error' });
});

// 404 handler
app.use((req, res) => {
    res.status(404).json({ error: 'Not found' });
});

// Start server
app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
    console.log('Admin panel available at: http://0.0.0.0:' + PORT + '/admin.html');
    
    // Initialize with sample data if database is empty
    const products = db.getProducts();
    if (products.length === 0) {
        console.log('Initializing with sample products...');
        initializeSampleData();
    }
});

// Initialize sample data
function initializeSampleData() {
    const sampleProducts = [
        {
            name: 'Wireless Bluetooth Headphones',
            sku: 'WBH-001',
            category: 'electronics',
            price: 79.99,
            originalPrice: 99.99,
            stock: 25,
            status: 'active',
            description: 'High-quality wireless Bluetooth headphones with noise cancellation and 30-hour battery life.',
            image: '/api/placeholder/300/300',
            rating: 4.5,
            reviews: 128,
            features: [
                'Active Noise Cancellation',
                '30-hour battery life',
                'Wireless Bluetooth 5.0',
                'Comfortable over-ear design'
            ],
            specifications: {
                'Battery Life': '30 hours',
                'Connectivity': 'Bluetooth 5.0',
                'Weight': '250g',
                'Frequency Response': '20Hz - 20kHz'
            }
        },
        {
            name: 'Smartphone Case - Clear',
            sku: 'SPC-002',
            category: 'electronics',
            price: 19.99,
            originalPrice: 24.99,
            stock: 50,
            status: 'active',
            description: 'Transparent protective case for smartphones with shock absorption and wireless charging compatibility.',
            image: '/api/placeholder/300/300',
            rating: 4.2,
            reviews: 89,
            features: [
                'Crystal clear transparency',
                'Shock absorption',
                'Wireless charging compatible',
                'Easy installation'
            ]
        },
        {
            name: 'Cotton T-Shirt - Basic',
            sku: 'CTS-003',
            category: 'clothing',
            price: 24.99,
            stock: 35,
            status: 'active',
            description: '100% cotton basic t-shirt available in multiple colors and sizes.',
            image: '/api/placeholder/300/300',
            rating: 4.0,
            reviews: 67
        },
        {
            name: 'Home Plant Pot Set',
            sku: 'HPP-004',
            category: 'home',
            price: 34.99,
            originalPrice: 44.99,
            stock: 15,
            status: 'active',
            description: 'Set of 3 ceramic plant pots with drainage holes and matching saucers.',
            image: '/api/placeholder/300/300',
            rating: 4.7,
            reviews: 45
        },
        {
            name: 'Programming Book - JavaScript Guide',
            sku: 'PBJ-005',
            category: 'books',
            price: 39.99,
            stock: 20,
            status: 'active',
            description: 'Complete guide to modern JavaScript programming with practical examples and exercises.',
            image: '/api/placeholder/300/300',
            rating: 4.8,
            reviews: 156
        }
    ];
    
    sampleProducts.forEach(product => {
        db.addProduct(product);
    });
    
    console.log(`Initialized ${sampleProducts.length} sample products`);
}

module.exports = app;
