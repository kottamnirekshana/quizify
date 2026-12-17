const express = require('express');
const Quiz = require('../models/Quiz');
const Attempt = require('../models/Attempt');
const { protect, authorize } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errors');

const router = express.Router();

// Strip the answer key before sending a quiz to a student.
const forStudent = (quiz) => {
  const obj = quiz.toObject({ virtuals: true });
  obj.questions = obj.questions.map(({ correctIndex, ...q }) => q);
  return obj;
};

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Browse library (any logged-in user). Filter by subject, category, difficulty, search text.
router.get(
  '/',
  protect,
  asyncHandler(async (req, res) => {
    const { subject, category, difficulty, q } = req.query;
    const filter = { isPublished: true };
    if (subject) filter.subject = new RegExp(`^${escapeRegex(String(subject))}$`, 'i');
    if (category) filter.category = new RegExp(`^${escapeRegex(String(category))}$`, 'i');
    if (['easy', 'medium', 'hard'].includes(difficulty)) filter.difficulty = difficulty;
    if (q) filter.title = new RegExp(escapeRegex(String(q)), 'i');

    const quizzes = await Quiz.find(filter)
      .select('-questions.correctIndex')
      .populate('createdBy', 'name')
      .sort('-createdAt');
    res.json({
      quizzes: quizzes.map((z) => ({
        id: z._id,
        title: z.title,
        description: z.description,
        subject: z.subject,
        category: z.category,
        difficulty: z.difficulty,
        questionCount: z.questions.length,
        totalMarks: z.totalMarks,
        createdBy: z.createdBy,
      })),
    });
  })
);

// Distinct subjects and categories, used by filter dropdowns.
router.get(
  '/meta/filters',
  protect,
  asyncHandler(async (req, res) => {
    const [subjects, categories] = await Promise.all([
      Quiz.distinct('subject', { isPublished: true }),
      Quiz.distinct('category', { isPublished: true }),
    ]);
    res.json({ subjects, categories });
  })
);

// Host: own quizzes (with answer key).
router.get(
  '/mine',
  protect,
  authorize('host', 'admin'),
  asyncHandler(async (req, res) => {
    const filter = req.user.role === 'admin' ? {} : { createdBy: req.user._id };
    const quizzes = await Quiz.find(filter).sort('-updatedAt');
    res.json({ quizzes });
  })
);

router.get(
  '/:id',
  protect,
  asyncHandler(async (req, res) => {
    const quiz = await Quiz.findById(req.params.id);
    if (!quiz) return res.status(404).json({ message: 'Quiz not found' });
    const isOwner = String(quiz.createdBy) === String(req.user._id) || req.user.role === 'admin';
    if (!quiz.isPublished && !isOwner) return res.status(404).json({ message: 'Quiz not found' });
    res.json({ quiz: isOwner ? quiz.toObject({ virtuals: true }) : forStudent(quiz) });
  })
);

router.post(
  '/',
  protect,
  authorize('host', 'admin'),
  asyncHandler(async (req, res) => {
    const { title, description, subject, category, difficulty, questions, isPublished } = req.body;
    const quiz = await Quiz.create({
      title,
      description,
      subject,
      category,
      difficulty,
      questions,
      isPublished,
      createdBy: req.user._id,
    });
    res.status(201).json({ quiz });
  })
);

router.put(
  '/:id',
  protect,
  authorize('host', 'admin'),
  asyncHandler(async (req, res) => {
    const quiz = await Quiz.findById(req.params.id);
    if (!quiz) return res.status(404).json({ message: 'Quiz not found' });
    if (String(quiz.createdBy) !== String(req.user._id) && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'You can only edit your own quizzes' });
    }
    ['title', 'description', 'subject', 'category', 'difficulty', 'questions', 'isPublished'].forEach(
      (k) => {
        if (req.body[k] !== undefined) quiz[k] = req.body[k];
      }
    );
    await quiz.save();
    res.json({ quiz });
  })
);

router.delete(
  '/:id',
  protect,
  authorize('host', 'admin'),
  asyncHandler(async (req, res) => {
    const quiz = await Quiz.findById(req.params.id);
    if (!quiz) return res.status(404).json({ message: 'Quiz not found' });
    if (String(quiz.createdBy) !== String(req.user._id) && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'You can only delete your own quizzes' });
    }
    await quiz.deleteOne();
    res.json({ message: 'Quiz deleted' });
  })
);

// Host: performance of students on one quiz.
router.get(
  '/:id/performance',
  protect,
  authorize('host', 'admin'),
  asyncHandler(async (req, res) => {
    const quiz = await Quiz.findById(req.params.id);
    if (!quiz) return res.status(404).json({ message: 'Quiz not found' });
    if (String(quiz.createdBy) !== String(req.user._id) && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not your quiz' });
    }
    const attempts = await Attempt.find({ quiz: quiz._id })
      .populate('student', 'name email')
      .sort('-createdAt');
    const count = attempts.length;
    const avg = count ? attempts.reduce((s, a) => s + a.percentage, 0) / count : 0;
    res.json({
      summary: { attempts: count, averagePercentage: Math.round(avg * 100) / 100 },
      attempts,
    });
  })
);

module.exports = router;
