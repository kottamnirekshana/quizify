const mongoose = require('mongoose');

const questionSchema = new mongoose.Schema({
  text: { type: String, required: true, trim: true },
  options: {
    type: [{ type: String, required: true, trim: true }],
    validate: [(v) => v.length >= 2 && v.length <= 6, 'A question needs 2 to 6 options'],
  },
  correctIndex: { type: Number, required: true, min: 0 },
  marks: { type: Number, default: 1, min: 0 },
  difficulty: { type: String, enum: ['easy', 'medium', 'hard'], default: 'medium' },
  timeLimit: { type: Number, default: 20, min: 5, max: 300 }, // seconds, used in live games
});

questionSchema.pre('validate', function (next) {
  if (this.correctIndex >= this.options.length) {
    return next(new Error('correctIndex must point to an existing option'));
  }
  next();
});

const quizSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, trim: true, default: '' },
    subject: { type: String, required: true, trim: true },
    category: { type: String, trim: true, default: 'General' },
    difficulty: { type: String, enum: ['easy', 'medium', 'hard'], default: 'medium' },
    questions: { type: [questionSchema], default: [] },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    isPublished: { type: Boolean, default: true },
  },
  { timestamps: true }
);

quizSchema.index({ subject: 1, category: 1, difficulty: 1 });
quizSchema.index({ title: 'text', subject: 'text', category: 'text' });

quizSchema.virtual('totalMarks').get(function () {
  return this.questions.reduce((s, q) => s + q.marks, 0);
});

module.exports = mongoose.model('Quiz', quizSchema);
