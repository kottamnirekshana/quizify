const Game = require('../models/Game');
const Attempt = require('../models/Attempt');
const { userFromToken } = require('../middleware/auth');

/*
 * Live quiz engine.
 *
 * Client -> server events
 *   host:join     { pin, token }                      host opens / re-opens the control screen
 *   host:start    { pin }                             lobby -> first question
 *   host:skip     { pin }                             end the current question early
 *   host:end      { pin }                             finish the game now
 *   player:join   { pin, nickname, token? }           join (guests need no token on "guest" games)
 *   player:answer { pin, questionIndex, selectedIndex }
 *
 * Server -> client events
 *   game:lobby        { pin, quizTitle, players[], accessPolicy }
 *   game:players      { players[] }
 *   joined            { playerId, nickname, status }
 *   question:start    { index, total, text, options, timeLimit, endsAt, marks }   (no answer key)
 *   question:progress { answered, total }                                          (host only)
 *   question:end      { index, correctIndex, leaderboard[], yourResult? }
 *   game:over         { leaderboard[] }
 *   error:message     { message }
 *
 * The timer lives on the server: clients only render a countdown from `endsAt`.
 */

const REVEAL_PAUSE_MS = 5000; // pause on the leaderboard before the next question
const ATTEMPT_LIMIT = { one: 1, two: 2 };
const LIVE = new Map(); // pin -> in-memory game state

const hostRoom = (pin) => `${pin}:host`;

function leaderboardOf(state, limit = 10) {
  return [...state.players.values()]
    .sort((a, b) => b.score - a.score || a.totalTimeMs - b.totalTimeMs)
    .slice(0, limit)
    .map((p, i) => ({
      rank: i + 1,
      playerId: p.id,
      nickname: p.nickname,
      score: p.score,
      correctAnswers: p.correctAnswers,
    }));
}

function playerList(state) {
  return [...state.players.values()].map((p) => ({
    playerId: p.id,
    nickname: p.nickname,
    connected: p.connected,
  }));
}

async function loadState(pin) {
  if (LIVE.has(pin)) return LIVE.get(pin);
  const game = await Game.findOne({ pin, status: 'lobby' }).populate('quiz');
  if (!game) return null;
  const state = {
    pin,
    gameId: game._id,
    hostId: String(game.host),
    accessPolicy: game.accessPolicy,
    quiz: game.quiz,
    status: 'lobby',
    players: new Map(), // playerId -> player
    userToPlayer: new Map(), // userId -> playerId (reconnect)
    currentIndex: -1,
    questionEndsAt: 0,
    questionStartedAt: 0,
    timer: null,
    nextTimer: null,
    answered: new Set(),
  };
  LIVE.set(pin, state);
  return state;
}

function scoreFor(question, remainingMs) {
  const total = question.timeLimit * 1000;
  const fraction = Math.max(0, Math.min(1, remainingMs / total));
  // Base 500 per mark for a correct answer, up to 1000 per mark for an instant one.
  return Math.round(question.marks * 1000 * (0.5 + 0.5 * fraction));
}

function clearTimers(state) {
  clearTimeout(state.timer);
  clearTimeout(state.nextTimer);
  state.timer = null;
  state.nextTimer = null;
}

function connectedCount(state) {
  return [...state.players.values()].filter((p) => p.connected).length;
}

function startQuestion(io, state) {
  state.currentIndex += 1;
  const q = state.quiz.questions[state.currentIndex];
  state.answered = new Set();
  state.questionStartedAt = Date.now();
  state.questionEndsAt = state.questionStartedAt + q.timeLimit * 1000;

  io.to(state.pin).emit('question:start', {
    index: state.currentIndex,
    total: state.quiz.questions.length,
    text: q.text,
    options: q.options,
    timeLimit: q.timeLimit,
    marks: q.marks,
    endsAt: state.questionEndsAt,
    serverNow: Date.now(),
  });
  io.to(hostRoom(state.pin)).emit('question:progress', {
    answered: 0,
    total: connectedCount(state),
  });

  state.timer = setTimeout(() => endQuestion(io, state), q.timeLimit * 1000 + 100);
}

function endQuestion(io, state) {
  if (state.status !== 'active' || state.timer === null) return; // already ended
  clearTimeout(state.timer);
  state.timer = null;

  const q = state.quiz.questions[state.currentIndex];
  const leaderboard = leaderboardOf(state);

  // Send each player their own result alongside the shared reveal.
  for (const p of state.players.values()) {
    const mine = p.answers[state.currentIndex];
    io.to(p.socketId).emit('question:end', {
      index: state.currentIndex,
      correctIndex: q.correctIndex,
      leaderboard,
      yourResult: mine
        ? { isCorrect: mine.isCorrect, pointsEarned: mine.points, totalScore: p.score }
        : { isCorrect: false, pointsEarned: 0, totalScore: p.score },
    });
  }
  io.to(hostRoom(state.pin)).emit('question:end', {
    index: state.currentIndex,
    correctIndex: q.correctIndex,
    leaderboard,
  });

  const isLast = state.currentIndex >= state.quiz.questions.length - 1;
  state.nextTimer = setTimeout(
    () => (isLast ? finishGame(io, state) : startQuestion(io, state)),
    REVEAL_PAUSE_MS
  );
}

async function finishGame(io, state) {
  if (state.status === 'finished') return;
  state.status = 'finished';
  clearTimers(state);

  const full = leaderboardOf(state, state.players.size || 1);
  io.to(state.pin).emit('game:over', { leaderboard: full.slice(0, 20) });

  try {
    const results = full.map((row) => {
      const p = state.players.get(row.playerId);
      return {
        user: p.userId || null,
        nickname: p.nickname,
        score: p.score,
        correctAnswers: p.correctAnswers,
        rank: row.rank,
      };
    });
    await Game.findByIdAndUpdate(state.gameId, {
      status: 'finished',
      finishedAt: new Date(),
      results,
    });

    // Logged-in players also get a history entry so live games count toward progress.
    const totalMarks = state.quiz.questions.reduce((s, q) => s + q.marks, 0);
    const docs = [];
    for (const p of state.players.values()) {
      if (!p.userId) continue;
      const answers = state.quiz.questions.map((q, i) => {
        const a = p.answers[i];
        return {
          questionId: q._id,
          selectedIndex: a ? a.selectedIndex : null,
          isCorrect: !!(a && a.isCorrect),
          marksAwarded: a && a.isCorrect ? q.marks : 0,
        };
      });
      const score = answers.reduce((s, a) => s + a.marksAwarded, 0);
      docs.push({
        student: p.userId,
        quiz: state.quiz._id,
        mode: 'live',
        answers,
        totalQuestions: state.quiz.questions.length,
        correctAnswers: answers.filter((a) => a.isCorrect).length,
        score,
        totalMarks,
        percentage: totalMarks ? Math.round((score / totalMarks) * 10000) / 100 : 0,
      });
    }
    if (docs.length) await Attempt.insertMany(docs);
  } catch (err) {
    console.error('Failed to persist live game results:', err.message);
  }

  // Keep state briefly so late clients can still read the final board, then free memory.
  setTimeout(() => LIVE.delete(state.pin), 10 * 60 * 1000).unref();
}

function registerLiveQuiz(io) {
  io.on('connection', (socket) => {
    const fail = (message) => socket.emit('error:message', { message });

    socket.on('host:join', async ({ pin, token } = {}) => {
      try {
        const user = await userFromToken(token);
        if (!user || !['host', 'admin'].includes(user.role)) return fail('Host login required');
        const state = await loadState(String(pin));
        if (!state) return fail('Game not found or already started on another server');
        if (state.hostId !== String(user._id) && user.role !== 'admin') {
          return fail('This is not your game');
        }
        socket.join(hostRoom(state.pin));
        socket.join(state.pin);
        socket.data.hostPin = state.pin;
        socket.emit('game:lobby', {
          pin: state.pin,
          quizTitle: state.quiz.title,
          accessPolicy: state.accessPolicy,
          status: state.status,
          players: playerList(state),
        });
      } catch (err) {
        console.error(err);
        fail('Could not open the game');
      }
    });

    socket.on('player:join', async ({ pin, nickname, token } = {}) => {
      try {
        const state = await loadState(String(pin));
        if (!state) return fail('No open game with that PIN');

        // Idempotent: this socket already holds a seat in this game (e.g. a duplicate emit).
        const seated = socket.data.player;
        if (seated && seated.pin === state.pin && state.players.has(seated.id)) {
          const me = state.players.get(seated.id);
          socket.emit('joined', { playerId: me.id, nickname: me.nickname, status: state.status });
          return;
        }

        const user = await userFromToken(token);
        const name = String(nickname || (user && user.name) || '').trim().slice(0, 20);
        if (!name) return fail('Please enter a nickname');

        // Reconnect: same account returning to the same game never counts as a new attempt.
        if (user && state.userToPlayer.has(String(user._id))) {
          const existing = state.players.get(state.userToPlayer.get(String(user._id)));
          existing.socketId = socket.id;
          existing.connected = true;
          socket.join(state.pin);
          socket.data.player = { pin: state.pin, id: existing.id };
          socket.emit('joined', { playerId: existing.id, nickname: existing.nickname, status: state.status });
          io.to(hostRoom(state.pin)).emit('game:players', { players: playerList(state) });
          return;
        }

        if (state.status !== 'lobby') return fail('This game has already started');

        // Access policy
        if (state.accessPolicy !== 'guest') {
          if (!user) return fail('You must be logged in to join this game');
          const limit = ATTEMPT_LIMIT[state.accessPolicy];
          const used = await Game.countDocuments({
            quiz: state.quiz._id,
            status: 'finished',
            'results.user': user._id,
          });
          if (used >= limit) {
            return fail(
              limit === 1
                ? 'You have already played this quiz (one attempt allowed)'
                : 'You have used both attempts allowed for this quiz'
            );
          }
        }

        if ([...state.players.values()].some((p) => p.nickname.toLowerCase() === name.toLowerCase())) {
          return fail('That nickname is taken, pick another');
        }

        const id = `p_${Math.random().toString(36).slice(2, 10)}`;
        state.players.set(id, {
          id,
          socketId: socket.id,
          userId: user ? user._id : null,
          nickname: name,
          score: 0,
          correctAnswers: 0,
          totalTimeMs: 0,
          answers: [],
          connected: true,
        });
        if (user) state.userToPlayer.set(String(user._id), id);

        socket.join(state.pin);
        socket.data.player = { pin: state.pin, id };
        socket.emit('joined', { playerId: id, nickname: name, status: state.status });
        io.to(state.pin).emit('game:players', { players: playerList(state) });
      } catch (err) {
        console.error(err);
        fail('Could not join the game');
      }
    });

    socket.on('host:start', async ({ pin } = {}) => {
      const state = LIVE.get(String(pin));
      if (!state || socket.data.hostPin !== state.pin) return fail('Not allowed');
      if (state.status !== 'lobby') return fail('Game already started');
      if (!state.players.size) return fail('Wait for at least one player to join');
      state.status = 'active';
      try {
        await Game.findByIdAndUpdate(state.gameId, { status: 'active', startedAt: new Date() });
      } catch (err) {
        console.error(err);
      }
      startQuestion(io, state);
    });

    socket.on('host:skip', ({ pin } = {}) => {
      const state = LIVE.get(String(pin));
      if (!state || socket.data.hostPin !== state.pin) return fail('Not allowed');
      endQuestion(io, state);
    });

    socket.on('host:end', ({ pin } = {}) => {
      const state = LIVE.get(String(pin));
      if (!state || socket.data.hostPin !== state.pin) return fail('Not allowed');
      if (state.status === 'lobby') {
        // Closing an unstarted game.
        io.to(state.pin).emit('game:over', { leaderboard: [] });
        Game.findByIdAndUpdate(state.gameId, { status: 'finished', finishedAt: new Date() }).catch(
          console.error
        );
        clearTimers(state);
        LIVE.delete(state.pin);
        return;
      }
      finishGame(io, state);
    });

    socket.on('player:answer', ({ pin, questionIndex, selectedIndex } = {}) => {
      const info = socket.data.player;
      const state = LIVE.get(String(pin));
      if (!info || !state || info.pin !== state.pin || state.status !== 'active') return;
      if (questionIndex !== state.currentIndex || state.timer === null) return;
      if (!Number.isInteger(selectedIndex)) return;

      const now = Date.now();
      if (now > state.questionEndsAt) return; // too late, server clock rules
      const player = state.players.get(info.id);
      if (!player || state.answered.has(player.id)) return;

      const q = state.quiz.questions[state.currentIndex];
      if (selectedIndex < 0 || selectedIndex >= q.options.length) return;

      state.answered.add(player.id);
      const isCorrect = selectedIndex === q.correctIndex;
      const points = isCorrect ? scoreFor(q, state.questionEndsAt - now) : 0;
      player.answers[state.currentIndex] = { selectedIndex, isCorrect, points };
      player.score += points;
      player.totalTimeMs += now - state.questionStartedAt;
      if (isCorrect) player.correctAnswers += 1;

      socket.emit('answer:received', { questionIndex });
      io.to(hostRoom(state.pin)).emit('question:progress', {
        answered: state.answered.size,
        total: connectedCount(state),
      });

      // Everyone connected has answered: no reason to wait out the clock.
      if (state.answered.size >= connectedCount(state)) endQuestion(io, state);
    });

    socket.on('disconnect', () => {
      const info = socket.data.player;
      if (!info) return;
      const state = LIVE.get(info.pin);
      const player = state && state.players.get(info.id);
      if (!player || player.socketId !== socket.id) return;
      player.connected = false;
      if (state.status === 'lobby' && !player.userId) {
        // Guests who leave the lobby are simply removed.
        state.players.delete(player.id);
      }
      io.to(hostRoom(state.pin)).emit('game:players', { players: playerList(state) });
    });
  });
}

module.exports = { registerLiveQuiz };
