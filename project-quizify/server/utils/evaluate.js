// Pure evaluation logic: compares submitted answers against the stored answer key.
// submitted: [{ questionId, selectedIndex }]
function evaluate(quiz, submitted = []) {
  const byId = new Map(submitted.map((a) => [String(a.questionId), a.selectedIndex]));
  let correctAnswers = 0;
  let score = 0;
  let totalMarks = 0;

  const answers = quiz.questions.map((q) => {
    totalMarks += q.marks;
    const raw = byId.get(String(q._id));
    const selectedIndex = Number.isInteger(raw) ? raw : null;
    const isCorrect = selectedIndex !== null && selectedIndex === q.correctIndex;
    if (isCorrect) {
      correctAnswers += 1;
      score += q.marks;
    }
    return {
      questionId: q._id,
      selectedIndex,
      isCorrect,
      marksAwarded: isCorrect ? q.marks : 0,
    };
  });

  const percentage = totalMarks ? Math.round((score / totalMarks) * 10000) / 100 : 0;
  return {
    answers,
    totalQuestions: quiz.questions.length,
    correctAnswers,
    score,
    totalMarks,
    percentage,
  };
}

module.exports = { evaluate };
