const express = require('express');
const Database = require('../database');

const router = express.Router();
const db = new Database();

// GET /api/orders - Get all orders (admin) or user orders
router.get('/', (req, res) => {
    try {
        const { status, customerId, limit = 50, page = 1 } = req.query;
        
        const filters = {};
        if (status) filters.status = status;
        if (customerId) filters.customerId = customerId;
        
        const allOrders = db.getOrders(filters);
        
        // Pagination
        const totalOrders = allOrders.length;
        const totalPages = Math.ceil(totalOrders / limit);
        const startIndex = (page - 1) * limit;
        const endIndex = startIndex + parseInt(limit);
        const orders = allOrders.slice(startIndex, endIndex);
        
        res.json({
            orders,
            total: totalOrders,
            page: parseInt(page),
            totalPages,
            hasNext: page < totalPages,
            hasPrev: page > 1
        });
        
    } catch (error) {
        console.error('Error getting orders:', error);
        res.status(500).json({ error: 'Failed to get orders' });
    }
});

// GET /api/orders/:id - Get single order by ID
router.get('/:id', (req, res) => {
    try {
        const { id } = req.params;
        const order = db.getOrder(id);
        
        if (!order) {
            return res.status(404).json({ error: 'Order not found' });
        }
        
        res.json(order);
        
    } catch (error) {
        console.error('Error getting order:', error);
        res.status(500).json({ error: 'Failed to get order' });
    }
});

// POST /api/orders - Create new order
router.post('/', (req, res) => {
    try {
        const orderData = req.body;
        
        // Validate required fields
        const requiredFields = ['customer', 'items', 'total'];
        const missingFields = requiredFields.filter(field => !orderData[field]);
        
        if (missingFields.length > 0) {
            return res.status(400).json({ 
                error: 'Missing required fields', 
                missingFields 
            });
        }
        
        // Validate customer data
        if (!orderData.customer.firstName || !orderData.customer.lastName || !orderData.customer.email) {
            return res.status(400).json({ error: 'Customer information is incomplete' });
        }
        
        // Validate items
        if (!Array.isArray(orderData.items) || orderData.items.length === 0) {
            return res.status(400).json({ error: 'Order must contain at least one item' });
        }
        
        // Validate total
        if (typeof orderData.total !== 'number' || orderData.total <= 0) {
            return res.status(400).json({ error: 'Order total must be a positive number' });
        }
        
        // Generate order number
        const orderNumber = generateOrderNumber();
        
        // Calculate order summary
        const itemsTotal = orderData.items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
        const shipping = orderData.shipping?.cost || 0;
        const tax = orderData.tax || (itemsTotal * 0.08);
        const calculatedTotal = itemsTotal + shipping + tax;
        
        // Create order object
        const order = {
            orderNumber,
            customer: {
                firstName: orderData.customer.firstName,
                lastName: orderData.customer.lastName,
                email: orderData.customer.email,
                phone: orderData.customer.phone || null
            },
            shipping: {
                address1: orderData.shipping?.address1 || '',
                address2: orderData.shipping?.address2 || '',
                city: orderData.shipping?.city || '',
                state: orderData.shipping?.state || '',
                zipCode: orderData.shipping?.zipCode || '',
                method: orderData.shipping?.method || 'standard',
                cost: shipping
            },
            payment: {
                method: orderData.payment?.method || 'credit',
                status: 'pending'
            },
            items: orderData.items.map(item => ({
                id: item.id,
                name: item.name,
                sku: item.sku || '',
                price: item.price,
                quantity: item.quantity,
                total: item.price * item.quantity
            })),
            summary: {
                subtotal: Math.round(itemsTotal * 100) / 100,
                shipping: Math.round(shipping * 100) / 100,
                tax: Math.round(tax * 100) / 100,
                total: Math.round(calculatedTotal * 100) / 100
            },
            total: Math.round(calculatedTotal * 100) / 100,
            status: 'pending',
            notes: orderData.notes || ''
        };
        
        // Save order to database
        const newOrder = db.addOrder(order);
        
        // Here you would typically:
        // 1. Process payment
        // 2. Update product inventory
        // 3. Send confirmation email
        // 4. Trigger fulfillment process
        
        // Simulate inventory update
        updateInventory(order.items);
        
        res.status(201).json({
            orderId: newOrder.id,
            orderNumber: newOrder.orderNumber,
            status: newOrder.status,
            total: newOrder.total,
            message: 'Order created successfully'
        });
        
    } catch (error) {
        console.error('Error creating order:', error);
        res.status(500).json({ error: 'Failed to create order' });
    }
});

// PATCH /api/orders/:id - Update order status
router.patch('/:id', (req, res) => {
    try {
        const { id } = req.params;
        const { status, notes, trackingNumber } = req.body;
        
        const validStatuses = ['pending', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded'];
        
        if (status && !validStatuses.includes(status)) {
            return res.status(400).json({ error: 'Invalid order status' });
        }
        
        const updateData = {};
        if (status) updateData.status = status;
        if (notes) updateData.notes = notes;
        if (trackingNumber) updateData.trackingNumber = trackingNumber;
        
        const updatedOrder = db.updateOrder(id, updateData);
        
        // Here you would typically:
        // 1. Send status update email to customer
        // 2. Log status change
        // 3. Trigger any status-specific workflows
        
        res.json({
            orderId: updatedOrder.id,
            status: updatedOrder.status,
            message: 'Order updated successfully'
        });
        
    } catch (error) {
        if (error.message === 'Order not found') {
            return res.status(404).json({ error: 'Order not found' });
        }
        console.error('Error updating order:', error);
        res.status(500).json({ error: 'Failed to update order' });
    }
});

// GET /api/orders/:id/status - Get order status and tracking
router.get('/:id/status', (req, res) => {
    try {
        const { id } = req.params;
        const order = db.getOrder(id);
        
        if (!order) {
            return res.status(404).json({ error: 'Order not found' });
        }
        
        const statusHistory = generateStatusHistory(order);
        
        res.json({
            orderId: order.id,
            orderNumber: order.orderNumber,
            status: order.status,
            trackingNumber: order.trackingNumber || null,
            estimatedDelivery: calculateEstimatedDelivery(order),
            statusHistory
        });
        
    } catch (error) {
        console.error('Error getting order status:', error);
        res.status(500).json({ error: 'Failed to get order status' });
    }
});

// POST /api/orders/:id/cancel - Cancel order
router.post('/:id/cancel', (req, res) => {
    try {
        const { id } = req.params;
        const { reason } = req.body;
        
        const order = db.getOrder(id);
        
        if (!order) {
            return res.status(404).json({ error: 'Order not found' });
        }
        
        if (['shipped', 'delivered'].includes(order.status)) {
            return res.status(400).json({ error: 'Cannot cancel order that has been shipped or delivered' });
        }
        
        const updateData = {
            status: 'cancelled',
            cancelReason: reason || 'Customer request',
            cancelledAt: new Date().toISOString()
        };
        
        const updatedOrder = db.updateOrder(id, updateData);
        
        // Restore inventory
        restoreInventory(order.items);
        
        res.json({
            orderId: updatedOrder.id,
            status: updatedOrder.status,
            message: 'Order cancelled successfully'
        });
        
    } catch (error) {
        console.error('Error cancelling order:', error);
        res.status(500).json({ error: 'Failed to cancel order' });
    }
});

// GET /api/orders/stats/overview - Get order statistics
router.get('/stats/overview', (req, res) => {
    try {
        const orders = db.getOrders();
        
        const stats = {
            total: orders.length,
            pending: orders.filter(o => o.status === 'pending').length,
            processing: orders.filter(o => o.status === 'processing').length,
            shipped: orders.filter(o => o.status === 'shipped').length,
            delivered: orders.filter(o => o.status === 'delivered').length,
            cancelled: orders.filter(o => o.status === 'cancelled').length,
            totalRevenue: orders.filter(o => !['cancelled', 'refunded'].includes(o.status))
                               .reduce((sum, order) => sum + order.total, 0),
            averageOrderValue: 0
        };
        
        const validOrders = orders.filter(o => !['cancelled', 'refunded'].includes(o.status));
        if (validOrders.length > 0) {
            stats.averageOrderValue = stats.totalRevenue / validOrders.length;
        }
        
        // Round monetary values
        stats.totalRevenue = Math.round(stats.totalRevenue * 100) / 100;
        stats.averageOrderValue = Math.round(stats.averageOrderValue * 100) / 100;
        
        res.json(stats);
        
    } catch (error) {
        console.error('Error getting order stats:', error);
        res.status(500).json({ error: 'Failed to get order statistics' });
    }
});

// Helper functions
function generateOrderNumber() {
    const timestamp = Date.now().toString();
    const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
    return `ORD-${timestamp}-${random}`;
}

function updateInventory(items) {
    // Simulate inventory update
    // In a real application, you would update product stock levels
    items.forEach(item => {
        try {
            const product = db.getProduct(item.id);
            if (product && product.stock >= item.quantity) {
                db.updateProduct(item.id, {
                    stock: product.stock - item.quantity
                });
            }
        } catch (error) {
            console.error(`Error updating inventory for product ${item.id}:`, error);
        }
    });
}

function restoreInventory(items) {
    // Restore inventory when order is cancelled
    items.forEach(item => {
        try {
            const product = db.getProduct(item.id);
            if (product) {
                db.updateProduct(item.id, {
                    stock: product.stock + item.quantity
                });
            }
        } catch (error) {
            console.error(`Error restoring inventory for product ${item.id}:`, error);
        }
    });
}

function generateStatusHistory(order) {
    const history = [
        {
            status: 'pending',
            timestamp: order.createdAt,
            description: 'Order placed successfully'
        }
    ];
    
    // Add processing status if order has progressed
    if (['processing', 'shipped', 'delivered'].includes(order.status)) {
        history.push({
            status: 'processing',
            timestamp: new Date(new Date(order.createdAt).getTime() + 2 * 60 * 60 * 1000).toISOString(),
            description: 'Order is being processed'
        });
    }
    
    // Add shipped status if order has been shipped
    if (['shipped', 'delivered'].includes(order.status)) {
        history.push({
            status: 'shipped',
            timestamp: new Date(new Date(order.createdAt).getTime() + 24 * 60 * 60 * 1000).toISOString(),
            description: 'Order has been shipped'
        });
    }
    
    // Add delivered status if order has been delivered
    if (order.status === 'delivered') {
        history.push({
            status: 'delivered',
            timestamp: new Date(new Date(order.createdAt).getTime() + 5 * 24 * 60 * 60 * 1000).toISOString(),
            description: 'Order has been delivered'
        });
    }
    
    return history;
}

function calculateEstimatedDelivery(order) {
    if (order.status === 'delivered') {
        return null;
    }
    
    const orderDate = new Date(order.createdAt);
    let deliveryDays = 5; // Default standard shipping
    
    if (order.shipping?.method === 'express') {
        deliveryDays = 3;
    } else if (order.shipping?.method === 'overnight') {
        deliveryDays = 1;
    }
    
    const estimatedDate = new Date(orderDate.getTime() + deliveryDays * 24 * 60 * 60 * 1000);
    return estimatedDate.toISOString().split('T')[0];
}

module.exports = router;
