const Database = require('./database');

class AmazonScraper {
    constructor() {
        this.db = new Database();
        this.progress = {
            status: 'idle',
            total: 0,
            processed: 0,
            successful: 0,
            failed: 0,
            results: []
        };
        this.delay = 1000; // Default delay between requests
    }
    
    async startScraping(query, category, count) {
        this.progress = {
            status: 'running',
            total: count,
            processed: 0,
            successful: 0,
            failed: 0,
            results: []
        };
        
        try {
            console.log(`Starting scraping for query: ${query}, category: ${category}, count: ${count}`);
            
            // Simulate Amazon product scraping with realistic delays
            for (let i = 0; i < count; i++) {
                await this.scrapeProduct(query, category, i);
                this.progress.processed++;
                
                // Add delay between requests to be respectful
                await this.sleep(this.delay);
            }
            
            this.progress.status = 'completed';
            
            // Update scraping statistics
            const stats = this.db.getScrapingStats();
            this.db.updateScrapingStats({
                total: stats.total + this.progress.processed,
                successful: stats.successful + this.progress.successful,
                failed: stats.failed + this.progress.failed
            });
            
            console.log(`Scraping completed. Success: ${this.progress.successful}, Failed: ${this.progress.failed}`);
            
        } catch (error) {
            console.error('Scraping failed:', error);
            this.progress.status = 'failed';
            this.progress.error = error.message;
        }
    }
    
    async scrapeProduct(query, category, index) {
        try {
            // Simulate realistic product data based on query and category
            const product = this.generateRealisticProduct(query, category, index);
            
            // Simulate success/failure rate (90% success rate)
            if (Math.random() > 0.1) {
                // Add product to database
                const addedProduct = this.db.addProduct(product);
                
                this.progress.successful++;
                this.progress.results.push({
                    success: true,
                    productName: product.name,
                    productId: addedProduct.id
                });
                
                console.log(`Successfully scraped and added: ${product.name}`);
            } else {
                // Simulate failure
                this.progress.failed++;
                this.progress.results.push({
                    success: false,
                    error: 'Failed to extract product data'
                });
                
                console.log(`Failed to scrape product ${index + 1}`);
            }
            
        } catch (error) {
            this.progress.failed++;
            this.progress.results.push({
                success: false,
                error: error.message
            });
            
            console.error(`Error scraping product ${index + 1}:`, error);
        }
    }
    
    generateRealisticProduct(query, category, index) {
        // Generate realistic product data based on query and category
        const queryWords = query.toLowerCase().split(' ');
        const productTemplates = this.getProductTemplates(category);
        
        // Select a random template
        const template = productTemplates[Math.floor(Math.random() * productTemplates.length)];
        
        // Generate product name incorporating query terms
        const productName = this.generateProductName(template, queryWords);
        
        // Generate realistic pricing
        const basePrice = template.basePrice + (Math.random() * template.priceRange);
        const price = Math.round(basePrice * 100) / 100;
        const originalPrice = price + (Math.random() * 20) + 5; // 5-25 dollars higher
        
        // Generate stock
        const stock = Math.floor(Math.random() * 100) + 1;
        
        // Generate rating
        const rating = Math.round((3.5 + Math.random() * 1.5) * 10) / 10; // 3.5-5.0 rating
        const reviews = Math.floor(Math.random() * 500) + 10;
        
        // Generate unique SKU
        const sku = this.generateSKU(category, index);
        
        return {
            name: productName,
            sku: sku,
            category: category,
            price: price,
            originalPrice: originalPrice,
            stock: stock,
            status: 'active',
            description: this.generateDescription(productName, template),
            image: `/api/placeholder/300/300`,
            rating: rating,
            reviews: reviews,
            features: template.features,
            specifications: this.generateSpecifications(template),
            source: 'amazon-scraper'
        };
    }
    
    getProductTemplates(category) {
        const templates = {
            electronics: [
                {
                    basePrice: 25,
                    priceRange: 200,
                    features: ['High quality', 'Durable design', 'Latest technology', 'Energy efficient'],
                    keywords: ['wireless', 'bluetooth', 'smart', 'digital', 'portable', 'rechargeable']
                },
                {
                    basePrice: 50,
                    priceRange: 300,
                    features: ['Premium build quality', 'Advanced features', 'User-friendly interface', 'Long battery life'],
                    keywords: ['pro', 'premium', 'ultra', 'max', 'plus', 'elite']
                }
            ],
            clothing: [
                {
                    basePrice: 15,
                    priceRange: 50,
                    features: ['Comfortable fit', 'Breathable fabric', 'Machine washable', 'Stylish design'],
                    keywords: ['cotton', 'casual', 'comfortable', 'stylish', 'premium', 'soft']
                },
                {
                    basePrice: 30,
                    priceRange: 100,
                    features: ['Designer quality', 'Premium materials', 'Perfect fit', 'Versatile style'],
                    keywords: ['designer', 'luxury', 'premium', 'elegant', 'fashion', 'trendy']
                }
            ],
            home: [
                {
                    basePrice: 20,
                    priceRange: 80,
                    features: ['Eco-friendly', 'Easy to clean', 'Space-saving design', 'Multi-functional'],
                    keywords: ['modern', 'decorative', 'functional', 'space-saving', 'stylish', 'practical']
                },
                {
                    basePrice: 40,
                    priceRange: 150,
                    features: ['Premium materials', 'Elegant design', 'Durable construction', 'Easy assembly'],
                    keywords: ['luxury', 'premium', 'elegant', 'sophisticated', 'designer', 'handcrafted']
                }
            ],
            books: [
                {
                    basePrice: 10,
                    priceRange: 30,
                    features: ['Comprehensive content', 'Expert author', 'Easy to understand', 'Practical examples'],
                    keywords: ['guide', 'handbook', 'complete', 'comprehensive', 'practical', 'essential']
                },
                {
                    basePrice: 15,
                    priceRange: 50,
                    features: ['Bestseller', 'Award-winning', 'In-depth analysis', 'Professional insights'],
                    keywords: ['bestseller', 'award-winning', 'professional', 'expert', 'advanced', 'masterclass']
                }
            ]
        };
        
        return templates[category] || templates.electronics;
    }
    
    generateProductName(template, queryWords) {
        const keywords = template.keywords;
        const selectedKeyword = keywords[Math.floor(Math.random() * keywords.length)];
        
        // Combine query words with template keywords
        const nameWords = [
            selectedKeyword,
            ...queryWords.slice(0, 2), // Take first 2 words from query
            this.getRandomAdjective()
        ];
        
        // Capitalize and join
        return nameWords
            .map(word => word.charAt(0).toUpperCase() + word.slice(1))
            .join(' ');
    }
    
    getRandomAdjective() {
        const adjectives = [
            'Deluxe', 'Pro', 'Ultra', 'Max', 'Plus', 'Premium', 'Elite', 'Advanced',
            'Smart', 'Compact', 'Portable', 'Wireless', 'Digital', 'Modern', 'Classic'
        ];
        return adjectives[Math.floor(Math.random() * adjectives.length)];
    }
    
    generateDescription(productName, template) {
        const descriptions = [
            `Experience the best with this amazing ${productName}. Features include ${template.features.slice(0, 2).join(' and ')}.`,
            `Discover the perfect ${productName} for your needs. Designed with ${template.features[0].toLowerCase()} and ${template.features[1].toLowerCase()}.`,
            `Get the most out of your ${productName}. This product offers ${template.features.slice(0, 3).join(', ')} and much more.`,
            `Transform your experience with this exceptional ${productName}. Built with quality and designed for performance.`
        ];
        
        return descriptions[Math.floor(Math.random() * descriptions.length)];
    }
    
    generateSpecifications(template) {
        const specs = {
            'Material': ['Plastic', 'Metal', 'Wood', 'Glass', 'Ceramic'][Math.floor(Math.random() * 5)],
            'Color': ['Black', 'White', 'Silver', 'Blue', 'Red'][Math.floor(Math.random() * 5)],
            'Weight': `${(Math.random() * 2 + 0.5).toFixed(1)}kg`,
            'Dimensions': `${Math.floor(Math.random() * 20 + 10)}cm x ${Math.floor(Math.random() * 15 + 5)}cm`
        };
        
        return specs;
    }
    
    generateSKU(category, index) {
        const categoryPrefix = {
            electronics: 'ELE',
            clothing: 'CLO',
            home: 'HOM',
            books: 'BOO'
        };
        
        const prefix = categoryPrefix[category] || 'GEN';
        const timestamp = Date.now().toString().slice(-6);
        const indexPart = String(index + 1).padStart(3, '0');
        
        return `${prefix}-${timestamp}-${indexPart}`;
    }
    
    getProgress() {
        return { ...this.progress };
    }
    
    getStats() {
        return this.db.getScrapingStats();
    }
    
    setDelay(delay) {
        this.delay = Math.max(500, delay); // Minimum 500ms delay
    }
    
    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
    
    // Simulate different scraping scenarios
    simulateError() {
        throw new Error('Simulated scraping error');
    }
    
    // Method to stop scraping (if needed)
    stopScraping() {
        if (this.progress.status === 'running') {
            this.progress.status = 'stopped';
            console.log('Scraping stopped by user');
        }
    }
}

// Export singleton instance
const scraperInstance = new AmazonScraper();
module.exports = scraperInstance;
