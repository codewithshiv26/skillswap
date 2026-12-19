const express = require('express');
const healthRoutes = require('./health.routes');
const authRoutes = require('./auth.routes');
const userRoutes = require('./user.routes');
const skillRoutes = require('./skill.routes');
const marketplaceRoutes = require('./marketplace.routes');
const { authLimiter } = require('../middleware/rateLimit');

const router = express.Router();

router.use(healthRoutes);
router.use('/auth', authLimiter, authRoutes);
router.use('/users', userRoutes);
router.use('/skills', skillRoutes);
router.use('/marketplace', marketplaceRoutes);

module.exports = router;
