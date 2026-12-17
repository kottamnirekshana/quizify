const express = require('express');
const Game = require('../models/Game');
const Quiz = require('../models/Quiz');
const { protect, authorize } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errors');

const router = express.Router();

async function generatePin() {
  for (let i = 0; i < 20; i += 1) {
    const pin = String(Math.floor(100000 + Math.random() * 900000));
    // A PIN may only be reused once the previous game using it has finished.
    // eslint-disable-next-line no-await-in-loop
    const clash = await Game.exists({ pin, status: { $ne: 'finished' } });
    if (!clash) return pin;
  }
  throw new Error('Could not allocate a game PIN, try again');
}

// Host creates a live game from one of their quizzes.
router.post(
  '/',
  protect,
  authorize('host', 'admin'),
  asyncHandler(async (req, res) => {
    const { quizId, accessPolicy = 'guest' } = req.body;
    if (!['guest', 'one', 'two'].includes(accessPolicy)) {
      return res.status(400).json({ message: 'accessPolicy must be guest, one or two' });
    }
    const quiz = await Quiz.findById(quizId);
    if (!quiz) return res.status(404).json({ message: 'Quiz not found' });
    if (String(quiz.createdBy) !== String(req.user._id) && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'You can only host your own quizzes' });
    }
    if (!quiz.questions.length) {
      return res.status(400).json({ message: 'Add at least one question before hosting' });
    }
    const pin = await generatePin();
    const game = await Game.create({ pin, quiz: quiz._id, host: req.user._id, accessPolicy });
    const base = process.env.CLIENT_URL || 'http://localhost:5173';
    res.status(201).json({
      gameId: game._id,
      pin,
      accessPolicy,
      inviteLink: `${base}/join?pin=${pin}`,
    });
  })
);

// Host: past games.
router.get(
  '/mine',
  protect,
  authorize('host', 'admin'),
  asyncHandler(async (req, res) => {
    const filter = req.user.role === 'admin' ? {} : { host: req.user._id };
    const games = await Game.find(filter).populate('quiz', 'title subject').sort('-createdAt').limit(50);
    res.json({ games });
  })
);

// Public lookup so the join screen can tell whether login is needed.
router.get(
  '/lookup/:pin',
  asyncHandler(async (req, res) => {
    const game = await Game.findOne({ pin: req.params.pin, status: { $ne: 'finished' } }).populate(
      'quiz',
      'title subject'
    );
    if (!game) return res.status(404).json({ message: 'No open game with that PIN' });
    res.json({
      pin: game.pin,
      status: game.status,
      accessPolicy: game.accessPolicy,
      requiresLogin: game.accessPolicy !== 'guest',
      quizTitle: game.quiz.title,
      subject: game.quiz.subject,
    });
  })
);

router.get(
  '/:id',
  protect,
  authorize('host', 'admin'),
  asyncHandler(async (req, res) => {
    const game = await Game.findById(req.params.id).populate('quiz', 'title subject');
    if (!game) return res.status(404).json({ message: 'Game not found' });
    if (String(game.host) !== String(req.user._id) && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Forbidden' });
    }
    res.json({ game });
  })
);

module.exports = router;
