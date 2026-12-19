const express = require('express');
const healthRoutes = require('./health.routes');
const authRoutes = require('./auth.routes');
const userRoutes = require('./user.routes');
const skillRoutes = require('./skill.routes');
const marketplaceRoutes = require('./marketplace.routes');
const swapRoutes = require('./swap.routes');
const chatRoutes = require('./chat.routes');
const reviewRoutes = require('./review.routes');
const adminRoutes = require('./admin.routes');
const { authLimiter } = require('../middleware/rateLimit');

const router = express.Router();

router.use(healthRoutes);
router.use('/auth', authLimiter, authRoutes);
router.use('/users', userRoutes);
router.use('/skills', skillRoutes);
router.use('/marketplace', marketplaceRoutes);
router.use(chatRoutes);
router.use(reviewRoutes);
router.use('/swaps', swapRoutes);
router.use('/admin', adminRoutes);

module.exports = router;
