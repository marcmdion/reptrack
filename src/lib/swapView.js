/** Same-pattern substitutes for today's plan. Local only; logged sets keep the name he used. */
export const SWAP_OPTIONS = {
  'Hack Squat': ['Leg Press', 'Goblet Squat'],
  'Dumbbell Romanian Deadlift': ['Romanian Deadlift', 'Leg Curl'],
  'Leg Curl': ['Dumbbell Romanian Deadlift', 'Leg Extension'],
  'Dumbbell Reverse Lunge': ['Bulgarian Split Squat', 'Walking Lunge'],
  'Standing Calf Raise': ['Seated Calf Raise'],
  'Bench Press': ['Incline Dumbbell Press', 'Dumbbell Bench Press'],
  'Chest-Supported Row': ['Seated Cable Row', 'Omni Row'],
  'Overhead Press': ['Seated Dumbbell Shoulder Press', 'Dumbbell Shoulder Press'],
  'Lat Pulldown': ['Pull-Ups', 'Close-Grip Lat Pulldown', 'Heavy Pulldowns'],
  'Dumbbell Curl': ['Hammer Curls', 'EZ Bar Curls'],
  'Tricep Pushdown': ['Overhead Tricep Extension'],
  'Incline Dumbbell Press': ['Bench Press', 'Incline DB Press'],
  'Seated Cable Row': ['Chest-Supported Row', 'Omni Row'],
  'Seated Dumbbell Shoulder Press': ['Overhead Press', 'Lateral Raise'],
  'Close-Grip Lat Pulldown': ['Pull-Ups', 'Lat Pulldown', 'Heavy Pulldowns'],
  'Pull-Ups': ['Lat Pulldown', 'Close-Grip Lat Pulldown', 'Heavy Pulldowns'],
  'Deadlift': ['Dumbbell Romanian Deadlift', 'Trap Bar Deadlift'],
  'Plyo Push-Ups': ['Push-Ups', 'Bench Press'],
  'Box Jumps': ['Jump Squats', 'Hack Squat'],
  'Med Ball Slams': ['Kettlebell Swings', 'Overhead Press'],
  'Kettlebell Swings': ['Med Ball Slams', 'Deadlift'],
  'Hanging Leg Raises': ['Plank', 'Cable Woodchoppers'],
  'Plank': ['Hanging Leg Raises', 'Dead Bug'],
  'Cable Woodchoppers': ['Hanging Leg Raises', 'Plank'],
  "Farmer's Walk": ['Plank', 'Standing Calf Raise'],
  'Lateral Raise': ['Seated Dumbbell Shoulder Press'],
  'Face Pull': ['Rear Delt Fly'],
  'Barbell Hip Thrust': ['Glute Bridge', 'Leg Press'],
  'Leg Press': ['Hack Squat', 'Leg Extension'],
  'Leg Extension': ['Leg Press', 'Hack Squat'],
};

export function swapChoices(name, takenNames = []) {
  const taken = new Set(takenNames);
  return (SWAP_OPTIONS[name] || []).filter((choice) => !taken.has(choice));
}

export function applyPlanSwaps(items, swaps = {}) {
  return (items || []).map((item) => {
    const next = swaps[item.name];
    if (!next || item.cardio) return item;
    return { ...item, name: next, swappedFrom: item.name };
  });
}
