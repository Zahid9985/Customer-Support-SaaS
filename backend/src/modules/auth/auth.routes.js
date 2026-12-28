const express = require('express');
const { z } = require('zod');
const validate = require('../../middleware/validate');
const { requireAuth } = require('../../middleware/auth');
const authService = require('./auth.service');

const router = express.Router();

const registerSchema = z.object({
  organizationName: z.string().min(2).max(100),
  organizationSlug: z.string().min(2).max(60).optional(),
  name: z.string().min(2).max(100),
  email: z.string().email(),
  password: z.string().min(8).max(128),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  organizationSlug: z.string().min(2).max(60).optional(),
});

const logoutSchema = z.object({
  refresh_token: z.string().min(1).optional(),
});

router.post('/register', validate(registerSchema), async (req, res, next) => {
  try {
    const result = await authService.registerOrganization(req.body);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

router.post('/login', validate(loginSchema), async (req, res, next) => {
  try {
    const result = await authService.login(req.body);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
});

router.post('/logout', requireAuth, validate(logoutSchema), async (req, res, next) => {
  try {
    const result = await authService.logout({
      userId: req.auth.userId,
      organizationId: req.auth.organizationId,
      refreshToken: req.body.refresh_token,
    });
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
