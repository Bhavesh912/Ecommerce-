const express = require('express');
const Database = require('../database');

const router = express.Router();
const db = new Database();

// GET /api/products - Get all products with filtering and pagination
router.get('/', (req, res) => {
    try {
        const {
            page = 1,
            limit = 12,
            category,
            search,
            minPrice,
            maxPrice,
            sortBy = 'name',
            random,
            exclude
        } = req.query;
        
        const filters = {
            category,
            search,
            minPrice,
            maxPrice,
            sortBy,
            random: random === 'true',
            exclude
        };
        
        // Remove undefined filters
        Object.keys(filters).forEach(key => {
            if (filters[key] === undefined || filters[key] === '') {
                delete filters[key];
            }
        });
        
        const allProducts = db.getProducts(filters);
        
        // Pagination
        const totalProducts = allProducts.length;
        const totalPages = Math.ceil(totalProducts / limit);
        const startIndex = (page - 1) * limit;
        const endIndex = startIndex + parseInt(limit);
        const products = allProducts.slice(startIndex, endIndex);
        
        res.json({
            products,
            total: totalProducts,
            page: parseInt(page),
            totalPages,
            hasNext: page < totalPages,
            hasPrev: page > 1
        });
        
    } catch (error) {
        console.error('Error getting products:', error);
        res.status(500).json({ error: 'Failed to get products' });
    }
});

// GET /api/products/:id - Get single product by ID
router.get('/:id', (req, res) => {
    try {
        const { id } = req.params;
        const product = db.getProduct(id);
        
        if (!product) {
            return res.status(404).json({ error: 'Product not found' });
        }
        
        res.json(product);
        
    } catch (error) {
        console.error('Error getting product:', error);
        res.status(500).json({ error: 'Failed to get product' });
    }
});

// POST /api/products - Create new product
router.post('/', (req, res) => {
    try {
        const productData = req.body;
        
        // Validate required fields
        const requiredFields = ['name', 'sku', 'category', 'price', 'stock'];
        const missingFields = requiredFields.filter(field => !productData[field]);
        
        if (missingFields.length > 0) {
            return res.status(400).json({ 
                error: 'Missing required fields', 
                missingFields 
            });
        }
        
        // Check if SKU already exists
        const existingProducts = db.getProducts();
        const existingProduct = existingProducts.find(p => p.sku === productData.sku);
        if (existingProduct) {
            return res.status(400).json({ error: 'Product with this SKU already exists' });
        }
        
        // Set defaults
        const product = {
            name: productData.name,
            sku: productData.sku,
            category: productData.category,
            price: parseFloat(productData.price),
            originalPrice: productData.originalPrice ? parseFloat(productData.originalPrice) : null,
            stock: parseInt(productData.stock),
            status: productData.status || 'active',
            description: productData.description || '',
            image: productData.image || null,
            rating: productData.rating || 0,
            reviews: productData.reviews || 0,
            features: productData.features || [],
            specifications: productData.specifications || {},
            source: productData.source || 'manual'
        };
        
        const newProduct = db.addProduct(product);
        res.status(201).json(newProduct);
        
    } catch (error) {
        console.error('Error creating product:', error);
        res.status(500).json({ error: 'Failed to create product' });
    }
});

// PUT /api/products/:id - Update product
router.put('/:id', (req, res) => {
    try {
        const { id } = req.params;
        const updateData = req.body;
        
        // Validate data types
        if (updateData.price !== undefined) {
            updateData.price = parseFloat(updateData.price);
        }
        if (updateData.originalPrice !== undefined) {
            updateData.originalPrice = parseFloat(updateData.originalPrice);
        }
        if (updateData.stock !== undefined) {
            updateData.stock = parseInt(updateData.stock);
        }
        if (updateData.rating !== undefined) {
            updateData.rating = parseFloat(updateData.rating);
        }
        if (updateData.reviews !== undefined) {
            updateData.reviews = parseInt(updateData.reviews);
        }
        
        const updatedProduct = db.updateProduct(id, updateData);
        res.json(updatedProduct);
        
    } catch (error) {
        if (error.message === 'Product not found') {
            return res.status(404).json({ error: 'Product not found' });
        }
        console.error('Error updating product:', error);
        res.status(500).json({ error: 'Failed to update product' });
    }
});

// PATCH /api/products/:id - Partially update product
router.patch('/:id', (req, res) => {
    try {
        const { id } = req.params;
        const updateData = req.body;
        
        const updatedProduct = db.updateProduct(id, updateData);
        res.json(updatedProduct);
        
    } catch (error) {
        if (error.message === 'Product not found') {
            return res.status(404).json({ error: 'Product not found' });
        }
        console.error('Error updating product:', error);
        res.status(500).json({ error: 'Failed to update product' });
    }
});

// DELETE /api/products/:id - Delete product
router.delete('/:id', (req, res) => {
    try {
        const { id } = req.params;
        
        db.deleteProduct(id);
        res.json({ message: 'Product deleted successfully' });
        
    } catch (error) {
        if (error.message === 'Product not found') {
            return res.status(404).json({ error: 'Product not found' });
        }
        console.error('Error deleting product:', error);
        res.status(500).json({ error: 'Failed to delete product' });
    }
});

// GET /api/products/:id/related - Get related products
router.get('/:id/related', (req, res) => {
    try {
        const { id } = req.params;
        const { limit = 4 } = req.query;
        
        const product = db.getProduct(id);
        if (!product) {
            return res.status(404).json({ error: 'Product not found' });
        }
        
        const relatedProducts = db.getProducts({
            category: product.category,
            exclude: id
        }).slice(0, parseInt(limit));
        
        res.json({ products: relatedProducts });
        
    } catch (error) {
        console.error('Error getting related products:', error);
        res.status(500).json({ error: 'Failed to get related products' });
    }
});

// GET /api/products/categories/list - Get all categories
router.get('/categories/list', (req, res) => {
    try {
        const products = db.getProducts();
        const categories = [...new Set(products.map(p => p.category))];
        
        const categoriesWithCounts = categories.map(category => ({
            name: category,
            count: products.filter(p => p.category === category).length
        }));
        
        res.json({ categories: categoriesWithCounts });
        
    } catch (error) {
        console.error('Error getting categories:', error);
        res.status(500).json({ error: 'Failed to get categories' });
    }
});

// POST /api/products/bulk - Bulk import products
router.post('/bulk', (req, res) => {
    try {
        const { products } = req.body;
        
        if (!Array.isArray(products)) {
            return res.status(400).json({ error: 'Products must be an array' });
        }
        
        const results = {
            success: 0,
            failed: 0,
            errors: []
        };
        
        products.forEach((productData, index) => {
            try {
                // Validate required fields
                const requiredFields = ['name', 'sku', 'category', 'price', 'stock'];
                const missingFields = requiredFields.filter(field => !productData[field]);
                
                if (missingFields.length > 0) {
                    throw new Error(`Missing required fields: ${missingFields.join(', ')}`);
                }
                
                db.addProduct(productData);
                results.success++;
                
            } catch (error) {
                results.failed++;
                results.errors.push({
                    index,
                    error: error.message,
                    product: productData.name || `Product ${index + 1}`
                });
            }
        });
        
        res.json(results);
        
    } catch (error) {
        console.error('Error bulk importing products:', error);
        res.status(500).json({ error: 'Failed to bulk import products' });
    }
});

// GET /api/products/stats/overview - Get product statistics
router.get('/stats/overview', (req, res) => {
    try {
        const products = db.getProducts();
        
        const stats = {
            total: products.length,
            active: products.filter(p => p.status === 'active').length,
            inactive: products.filter(p => p.status === 'inactive').length,
            lowStock: products.filter(p => p.stock < 10).length,
            outOfStock: products.filter(p => p.stock === 0).length,
            categories: {}
        };
        
        // Category breakdown
        products.forEach(product => {
            if (!stats.categories[product.category]) {
                stats.categories[product.category] = 0;
            }
            stats.categories[product.category]++;
        });
        
        res.json(stats);
        
    } catch (error) {
        console.error('Error getting product stats:', error);
        res.status(500).json({ error: 'Failed to get product statistics' });
    }
});

module.exports = router;
