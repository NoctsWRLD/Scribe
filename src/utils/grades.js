export function average(values) {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
}

/**
 * The lowest next grade that brings the average to the target, counting
 * x.5 as the higher grade (the usual rounding; the teacher decides in the end).
 * 1 means any grade will do; null means one grade is not enough.
 */
export function neededGrade(values, target) {
  for (let grade = 1; grade <= 5; grade += 1) {
    if (average([...values, grade]) >= target - 0.5) return grade;
  }
  return null;
}
