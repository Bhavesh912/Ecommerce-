const express = require('express');

const router = express.Router();

// Note: This is a simple implementation since we're using client-side cart storage
// In a real application, you would store cart data in a database with user sessions

// GET /api/cart/validate - Validate cart items and return updated pricing
router.post('/validate', (req, res) => {
    try {
        const { items } = req.body;
        
        if (!Array.isArray(items)) {
            return res.status(400).json({ error: 'Items must be an array' });
        }
        
        // Here you would typically validate items against current product data
        // and return updated prices, availability, etc.
        
        const validatedItems = items.map(item => {
            // Basic validation
            return {
                id: item.id,
                name: item.name,
                price: parseFloat(item.price),
                quantity: parseInt(item.quantity),
                image: item.image,
                sku: item.sku,
                category: item.category,
                available: true, // You would check actual availability here
                total: parseFloat(item.price) * parseInt(item.quantity)
            };
        });
        
        const subtotal = validatedItems.reduce((sum, item) => sum + item.total, 0);
        const shipping = subtotal > 50 ? 0 : 9.99; // Free shipping over $50
        const tax = subtotal * 0.08; // 8% tax
        const total = subtotal + shipping + tax;
        
        res.json({
            items: validatedItems,
            summary: {
                subtotal: Math.round(subtotal * 100) / 100,
                shipping: Math.round(shipping * 100) / 100,
                tax: Math.round(tax * 100) / 100,
                total: Math.round(total * 100) / 100
            }
        });
        
    } catch (error) {
        console.error('Error validating cart:', error);
        res.status(500).json({ error: 'Failed to validate cart' });
    }
});

// POST /api/cart/promo - Apply promo code
router.post('/promo', (req, res) => {
    try {
        const { code, subtotal } = req.body;
        
        if (!code || !subtotal) {
            return res.status(400).json({ error: 'Code and subtotal are required' });
        }
        
        // Define available promo codes
        const promoCodes = {
            'SAVE10': {
                type: 'percentage',
                value: 0.10,
                minOrder: 25,
                description: '10% off orders over $25'
            },
            'WELCOME': {
                type: 'percentage',
                value: 0.15,
                minOrder: 50,
                description: '15% off orders over $50'
            },
            'FREESHIP': {
                type: 'shipping',
                value: 0,
                minOrder: 0,
                description: 'Free shipping on any order'
            },
            'SAVE5': {
                type: 'fixed',
                value: 5,
                minOrder: 30,
                description: '$5 off orders over $30'
            }
        };
        
        const promo = promoCodes[code.toUpperCase()];
        
        if (!promo) {
            return res.status(400).json({ error: 'Invalid promo code' });
        }
        
        if (subtotal < promo.minOrder) {
            return res.status(400).json({ 
                error: `This promo code requires a minimum order of $${promo.minOrder}` 
            });
        }
        
        let discount = 0;
        let shippingDiscount = 0;
        
        switch (promo.type) {
            case 'percentage':
                discount = subtotal * promo.value;
                break;
            case 'fixed':
                discount = promo.value;
                break;
            case 'shipping':
                shippingDiscount = subtotal > 50 ? 0 : 9.99; // Remove shipping cost
                break;
        }
        
        res.json({
            valid: true,
            code: code.toUpperCase(),
            description: promo.description,
            discount: Math.round(discount * 100) / 100,
            shippingDiscount: Math.round(shippingDiscount * 100) / 100
        });
        
    } catch (error) {
        console.error('Error applying promo code:', error);
        res.status(500).json({ error: 'Failed to apply promo code' });
    }
});

// GET /api/cart/shipping - Calculate shipping costs
router.post('/shipping', (req, res) => {
    try {
        const { items, address, method = 'standard' } = req.body;
        
        if (!Array.isArray(items)) {
            return res.status(400).json({ error: 'Items must be an array' });
        }
        
        const subtotal = items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
        
        let shippingCost = 0;
        let estimatedDays = '5-7';
        
        // Calculate shipping based on method
        switch (method) {
            case 'standard':
                shippingCost = subtotal > 50 ? 0 : 9.99;
                estimatedDays = '5-7';
                break;
            case 'express':
                shippingCost = 9.99;
                estimatedDays = '2-3';
                break;
            case 'overnight':
                shippingCost = 19.99;
                estimatedDays = '1';
                break;
            default:
                return res.status(400).json({ error: 'Invalid shipping method' });
        }
        
        // Address-based adjustments (simplified)
        if (address && address.state) {
            // Add surcharge for remote areas (simplified logic)
            const remotePremiumStates = ['AK', 'HI'];
            if (remotePremiumStates.includes(address.state.toUpperCase())) {
                shippingCost += 5.00;
            }
        }
        
        res.json({
            method,
            cost: Math.round(shippingCost * 100) / 100,
            estimatedDays,
            description: `${method.charAt(0).toUpperCase() + method.slice(1)} shipping (${estimatedDays} business days)`
        });
        
    } catch (error) {
        console.error('Error calculating shipping:', error);
        res.status(500).json({ error: 'Failed to calculate shipping' });
    }
});

// POST /api/cart/estimate - Get cart totals estimate
router.post('/estimate', (req, res) => {
    try {
        const { items, shippingMethod = 'standard', promoCode, address } = req.body;
        
        if (!Array.isArray(items)) {
            return res.status(400).json({ error: 'Items must be an array' });
        }
        
        const subtotal = items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
        
        // Calculate shipping
        let shipping = 0;
        switch (shippingMethod) {
            case 'standard':
                shipping = subtotal > 50 ? 0 : 9.99;
                break;
            case 'express':
                shipping = 9.99;
                break;
            case 'overnight':
                shipping = 19.99;
                break;
        }
        
        // Apply promo code if provided
        let discount = 0;
        let shippingDiscount = 0;
        if (promoCode) {
            // This would typically call the promo endpoint
            // For now, simplified logic
            if (promoCode.toUpperCase() === 'SAVE10' && subtotal >= 25) {
                discount = subtotal * 0.10;
            } else if (promoCode.toUpperCase() === 'FREESHIP') {
                shippingDiscount = shipping;
            }
        }
        
        const discountedSubtotal = subtotal - discount;
        const finalShipping = shipping - shippingDiscount;
        const tax = discountedSubtotal * 0.08; // 8% tax
        const total = discountedSubtotal + finalShipping + tax;
        
        res.json({
            subtotal: Math.round(subtotal * 100) / 100,
            discount: Math.round(discount * 100) / 100,
            shipping: Math.round(finalShipping * 100) / 100,
            tax: Math.round(tax * 100) / 100,
            total: Math.round(total * 100) / 100,
            itemCount: items.reduce((sum, item) => sum + item.quantity, 0)
        });
        
    } catch (error) {
        console.error('Error calculating estimate:', error);
        res.status(500).json({ error: 'Failed to calculate estimate' });
    }
});

// GET /api/cart/recommendations - Get recommended products for cart
router.get('/recommendations', (req, res) => {
    try {
        // This would typically analyze cart contents and suggest related products
        // For now, return some sample recommendations
        
        const recommendations = [
            {
                id: 1,
                name: 'Recommended Product 1',
                price: 19.99,
                image: '/api/placeholder/100/100',
                reason: 'Frequently bought together'
            },
            {
                id: 2,
                name: 'Recommended Product 2',
                price: 24.99,
                image: '/api/placeholder/100/100',
                reason: 'Customers also viewed'
            },
            {
                id: 3,
                name: 'Recommended Product 3',
                price: 15.99,
                image: '/api/placeholder/100/100',
                reason: 'Complete your setup'
            }
        ];
        
        res.json({ recommendations });
        
    } catch (error) {
        console.error('Error getting recommendations:', error);
        res.status(500).json({ error: 'Failed to get recommendations' });
    }
});

module.exports = router;
