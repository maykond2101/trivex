const express = require('express');
const router = express.Router();

const { auth, requireRole } = require('../middlewares/auth');
const upload = require('../middlewares/upload');

const authCtrl = require('../controllers/authController');
const vehicleCtrl = require('../controllers/vehicleController');
const clientCtrl = require('../controllers/clientController');
const rentalCtrl = require('../controllers/rentalController');
const maintenanceCtrl = require('../controllers/maintenanceController');
const dashCtrl = require('../controllers/dashboardController');

// ─── AUTH ──────────────────────────────────────────────────────────────────
router.post('/auth/login', authCtrl.login);
router.get('/auth/me', auth, authCtrl.me);
router.put('/auth/password', auth, authCtrl.changePassword);

// ─── DASHBOARD ─────────────────────────────────────────────────────────────
router.get('/dashboard/summary', auth, dashCtrl.summary);
router.get('/dashboard/alerts', auth, dashCtrl.alerts);
router.get('/dashboard/revenue-per-vehicle', auth, dashCtrl.revenuePerVehicle);

// ─── VEHICLES ──────────────────────────────────────────────────────────────
router.get('/vehicles', auth, vehicleCtrl.list);
router.post('/vehicles', auth, upload.single('photo'), vehicleCtrl.create);
router.get('/vehicles/:id', auth, vehicleCtrl.getOne);
router.put('/vehicles/:id', auth, upload.single('photo'), vehicleCtrl.update);
router.delete('/vehicles/:id', auth, requireRole('admin', 'superadmin'), vehicleCtrl.remove);

// ─── CLIENTS ───────────────────────────────────────────────────────────────
router.get('/clients', auth, clientCtrl.list);
router.post('/clients', auth, upload.fields([
  { name: 'photo', maxCount: 1 },
  { name: 'cnh', maxCount: 1 },
  { name: 'residence_proof', maxCount: 1 },
  { name: 'income_proof', maxCount: 1 },
]), clientCtrl.create);
router.get('/clients/:id', auth, clientCtrl.getOne);
router.put('/clients/:id', auth, clientCtrl.update);
router.delete('/clients/:id', auth, requireRole('admin', 'superadmin'), clientCtrl.remove);

// ─── RENTALS ───────────────────────────────────────────────────────────────
router.get('/rentals', auth, rentalCtrl.list);
router.post('/rentals', auth, rentalCtrl.create);
router.get('/rentals/:id', auth, rentalCtrl.getOne);
router.post('/rentals/:id/finish', auth, rentalCtrl.finish);
router.patch('/rentals/:id/status', auth, rentalCtrl.updateStatus);

// ─── MAINTENANCE ───────────────────────────────────────────────────────────
router.get('/maintenance', auth, maintenanceCtrl.list);
router.post('/maintenance', auth, maintenanceCtrl.create);
router.delete('/maintenance/:id', auth, requireRole('admin', 'superadmin'), maintenanceCtrl.remove);

module.exports = router;

// ─── USERS ────────────────────────────────────────────────────────────────
const userCtrl = require('../controllers/userController');
router.get('/users', auth, requireRole('admin', 'superadmin'), userCtrl.list);
router.post('/users', auth, requireRole('admin', 'superadmin'), userCtrl.create);
router.patch('/users/:id', auth, requireRole('admin', 'superadmin'), userCtrl.toggle);
