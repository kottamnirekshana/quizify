const express = require('express');
const Quiz = require('../models/Quiz');
const Attempt = require('../models/Attempt');
const { protect, authorize } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errors');
const { evaluate } = require('../utils/evaluate');

const router = express.Router();

// Submit answers for a practice quiz; evaluated instantly against the stored key.
router.post(
  '/quizzes/:quizId/submit',
  protect,
  authorize('student'),
  asyncHandler(async (req, res) => {
    const quiz = await Quiz.findById(req.params.quizId);
    if (!quiz || !quiz.isPublished) return res.status(404).json({ message: 'Quiz not found' });
    if (!quiz.questions.length) return res.status(400).json({ message: 'Quiz has no questions' });
    if (!Array.isArray(req.body.answers)) {
      return res.status(400).json({ message: 'answers must be an array' });
    }

    const result = evaluate(quiz, req.body.answers);
    const attempt = await Attempt.create({
      student: req.user._id,
      quiz: quiz._id,
      mode: 'practice',
      ...result,
    });

    // Return a review that now reveals the correct answers.
    const review = quiz.questions.map((q, i) => ({
      questionId: q._id,
      text: q.text,
      options: q.options,
      correctIndex: q.correctIndex,
      selectedIndex: result.answers[i].selectedIndex,
      isCorrect: result.answers[i].isCorrect,
    }));

    res.status(201).json({
      attemptId: attempt._id,
      totalQuestions: result.totalQuestions,
      correctAnswers: result.correctAnswers,
      score: result.score,
      totalMarks: result.totalMarks,
      percentage: result.percentage,
      review,
    });
  })
);

// Student history with aggregate stats.
router.get(
  '/mine',
  protect,
  authorize('student'),
  asyncHandler(async (req, res) => {
    const attempts = await Attempt.find({ student: req.user._id })
      .populate('quiz', 'title subject category difficulty')
      .select('-answers')
      .sort('-createdAt');
    const count = attempts.length;
    const avg = count ? attempts.reduce((s, a) => s + a.percentage, 0) / count : 0;
    const best = count ? Math.max(...attempts.map((a) => a.percentage)) : 0;
    res.json({
      stats: {
        attempts: count,
        averagePercentage: Math.round(avg * 100) / 100,
        bestPercentage: best,
      },
      attempts,
    });
  })
);

router.get(
  '/:id',
  protect,
  asyncHandler(async (req, res) => {
    const attempt = await Attempt.findById(req.params.id).populate('quiz');
    if (!attempt) return res.status(404).json({ message: 'Attempt not found' });
    const quizOwner = attempt.quiz && String(attempt.quiz.createdBy) === String(req.user._id);
    const allowed =
      String(attempt.student) === String(req.user._id) || quizOwner || req.user.role === 'admin';
    if (!allowed) return res.status(403).json({ message: 'Forbidden' });
    res.json({ attempt });
  })
);

module.exports = router;
