const mongoose = require('mongoose');

// Persisted record of a live game (results, for history and host monitoring).
// Live in-flight state (timers, current question) is kept in memory by the socket engine.
const playerResultSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    nickname: { type: String, required: true },
    score: { type: Number, default: 0 },
    correctAnswers: { type: Number, default: 0 },
    rank: { type: Number, default: 0 },
  },
  { _id: false }
);

const gameSchema = new mongoose.Schema(
  {
    pin: { type: String, required: true, index: true },
    quiz: { type: mongoose.Schema.Types.ObjectId, ref: 'Quiz', required: true },
    host: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    // guest: unlimited, no login needed | one: 1 attempt per account | two: 2 attempts per account
    accessPolicy: { type: String, enum: ['guest', 'one', 'two'], default: 'guest' },
    status: { type: String, enum: ['lobby', 'active', 'finished'], default: 'lobby' },
    results: [playerResultSchema],
    startedAt: Date,
    finishedAt: Date,
  },
  { timestamps: true }
);

module.exports = mongoose.model('Game', gameSchema);
