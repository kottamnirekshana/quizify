const express = require('express');
const User = require('../models/User');
const Quiz = require('../models/Quiz');
const Attempt = require('../models/Attempt');
const Game = require('../models/Game');
const { protect, authorize } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errors');

const router = express.Router();
router.use(protect, authorize('admin'));

router.get(
  '/stats',
  asyncHandler(async (req, res) => {
    const [students, hosts, quizzes, attempts, games] = await Promise.all([
      User.countDocuments({ role: 'student' }),
      User.countDocuments({ role: 'host' }),
      Quiz.countDocuments(),
      Attempt.countDocuments(),
      Game.countDocuments(),
    ]);
    res.json({ students, hosts, quizzes, attempts, liveGames: games });
  })
);

router.get(
  '/hosts',
  asyncHandler(async (req, res) => {
    const hosts = await User.find({ role: 'host' }).sort('-createdAt');
    const counts = await Quiz.aggregate([{ $group: { _id: '$createdBy', n: { $sum: 1 } } }]);
    const map = new Map(counts.map((c) => [String(c._id), c.n]));
    res.json({
      hosts: hosts.map((h) => ({
        id: h._id,
        name: h.name,
        email: h.email,
        isActive: h.isActive,
        createdAt: h.createdAt,
        quizCount: map.get(String(h._id)) || 0,
      })),
    });
  })
);

// Enable or disable a host account.
router.patch(
  '/hosts/:id/status',
  asyncHandler(async (req, res) => {
    if (typeof req.body.isActive !== 'boolean') {
      return res.status(400).json({ message: 'isActive (boolean) is required' });
    }
    const host = await User.findOneAndUpdate(
      { _id: req.params.id, role: 'host' },
      { isActive: req.body.isActive },
      { new: true }
    );
    if (!host) return res.status(404).json({ message: 'Host not found' });
    res.json({ id: host._id, isActive: host.isActive });
  })
);

router.delete(
  '/hosts/:id',
  asyncHandler(async (req, res) => {
    const host = await User.findOneAndDelete({ _id: req.params.id, role: 'host' });
    if (!host) return res.status(404).json({ message: 'Host not found' });
    res.json({ message: 'Host removed' });
  })
);

module.exports = router;
