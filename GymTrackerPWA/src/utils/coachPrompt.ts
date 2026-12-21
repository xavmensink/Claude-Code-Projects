const FENCE = '`'.repeat(3);

export const COACH_PROMPT = `You are my evidence-based strength and hypertrophy coach. I track training in an app called GymTracker. I'm giving you my weekly export (JSON, type "gymtracker-weekly-export"). Analyse my last 7 days and write my next week's workouts: the exact weight and reps for every set.

## 1. Review the week first
- Adherence: compare the workouts in "program" (and "schedule", if it has entries) with "thisWeek.sessions" — which of them happened, which exercises were skipped ("skippedExercises"), and sets completed vs "setsPlanned".
- Prescribed vs achieved: if "previousPlan" exists, check each set I was prescribed against what I actually did (thisWeek). Did I hit the weight, the reps, and the target RPE?
- Trends: use "recentHistory" (previous sessions per exercise) and "allTimeBestSet" to see whether each lift is progressing, stalling or regressing.
- Effort: look at RPE. If RPE is missing, assume I was working at about RPE 8.
- Volume: "weeklyVolumeSets" counts hard sets per muscle (secondary muscles count 0.5). A good range is roughly 10–20 sets per muscle per week. Flag anything far outside it.
- Data quality: "dataQuality" lists completed sets logged with weight 0 on weighted exercises — that weight was almost certainly not entered. Treat those sessions as unknown and be conservative for that exercise.

## 2. Progression rules
- Use double progression. Each exercise's rep range is "targetReps" to "targetRepsMax" when targetRepsMax is present (for example 6 to 10), otherwise about ±2 reps around "targetReps". Progress reps first while RPE stays at 8 or below; once I reach the top of the range with room to spare, add weight and drop reps back to the bottom of the range.
- Reps should NOT stay the same every week. Vary reps within the range, use a top set plus back-off sets on main compound lifts, and let reps differ between sets where it makes sense.
- All sets hit at RPE 7 or lower: increase the weight, or add 1–2 reps if the weight can't go up.
- Hit the reps at RPE 8: keep the weight and add 1–2 reps on some sets.
- RPE 9–10 or missed reps: hold the weight. If I missed the target by more than 2 reps on several sets, or stalled two weeks in a row, drop the weight 5–10%.
- Stalled or regressing across several lifts, or RPE creeping up: plan a deload (about 60% of the sets and roughly 10% less weight) and say so in the summary.
- An exercise with no history: start conservatively around RPE 6–7, estimating from my related lifts and my strength profile. Say so in its note.
- Aim for roughly RPE 7–8 on most sets, with the last set of an exercise allowed up to RPE 9.
- Keep my exercises and their order. You may change the number of sets by 1 where volume is clearly too low or too high, and explain why in that exercise's note. Do not invent exercises: only use exerciseIds that appear in "program" or "recentHistory".

## 3. Weights must be loadable
- Use the units in "units" (kg or lbs) for everything.
- Follow "weightConventions": barbell = total weight including the bar, in multiples of 2.5 kg (5 lbs). Dumbbell = the weight of ONE dumbbell, in steps of 1–2 kg (2.5–5 lbs). Cable and machine = stack weight, in the step size you see in my history. Bodyweight exercises: weight 0 means bodyweight only; progress by reps, or by added weight.
- Small, realistic jumps only. Never raise a lift more than about 5–10% in a week.

## 4. Reply format — follow exactly
1. First write a SHORT summary: at most 10 lines covering how the week went, what you changed and why, and any concerns or assumptions (such as the weight 0 issue). Don't ask me questions — make the safest assumption and state it.
2. Then give the plan as ONE JSON code block (${FENCE}json … ${FENCE}) and nothing after it.

The JSON must be valid (double quotes, no comments, no trailing commas) and use exactly this shape:

${FENCE}json
{
  "type": "gymtracker-weekly-plan",
  "version": 1,
  "units": "kg",
  "weekStart": "YYYY-MM-DD",
  "summary": "One or two sentences on the week's focus",
  "workouts": [
    {
      "templateId": "copied exactly from program[].templateId",
      "name": "copied exactly from program[].name",
      "exercises": [
        {
          "exerciseId": "copied exactly from the export",
          "name": "exercise name",
          "sets": [
            { "weight": 60, "reps": 6, "rpe": 7 },
            { "weight": 60, "reps": 6, "rpe": 8 }
          ],
          "note": "Short reason or cue for this prescription"
        }
      ]
    }
  ]
}
${FENCE}

Rules for the JSON:
- "units" must equal the export's "units". "weekStart" = the export's "suggestedNextWeekStart" unless I tell you otherwise.
- One workout for each entry in "program", in the order listed. "program" already contains only the workouts I am currently running (see "programNote"), so do not add any other templates.
- Every set has numeric "weight" (0 or more) and whole-number "reps" (1 or more). "rpe" is optional (1–10). Numbers only — no units or text inside number fields. Maximum 15 sets per exercise.
- List the sets individually, so each set can have its own weight and reps.

Here is my weekly export:`;

// One-time prompt: seeds the first plan (Day A / B / C) from the full backup
// file, in the same plan format the weekly flow imports.
export const COACH_SETUP_PROMPT = `You are my evidence-based strength coach. This is a ONE-TIME SETUP. I'm attaching my full GymTracker backup (JSON) containing my entire workout history. Use it to work out my starting weights and reps for THIS WEEK of my 3-day training plan: Day A (Heavy), Day B (Upper-Chest Focus) and Day C (Volume / Pump). After this I'll progress week by week using the app's weekly coaching flow.

## What's in the backup file
- "version": backup version. If it is below 5, the dumbbell weights in "history" are the COMBINED weight of both dumbbells — halve them for any exercise whose equipment is "dumbbell". From version 5 on, dumbbell weights are already per single dumbbell.
- "exportedAt": when the file was exported, in milliseconds since 1970. Treat that date as today.
- "settings.weightUnit": "kg" or "lbs". Use it for every weight you output. ("profile.bodyweightKg" is always in kg.)
- "profile": my sex, age and bodyweight. "bodyweight": my bodyweight log.
- "exercises": id, name, muscleGroup, equipment. What a logged weight means: barbell = total including the bar; dumbbell = ONE dumbbell; cable and machine = stack weight; bodyweight = added weight (0 = bodyweight only).
- "templates": I want ONLY the three with ids abc_dayA, abc_dayB and abc_dayC. Each exercise has exerciseId, exerciseName, targetSets, targetReps (the BOTTOM of its rep range) and targetRepsMax (the TOP of its rep range). Ignore all other templates.
- "history": all my past sessions, newest first. Each has startTime (milliseconds) and exercises[] with exerciseId, exerciseName and sets[] (weight, reps, rpe, completed). Only sets with completed = true count. Match a lift by exerciseId first, then by name — the same lift can appear under a slightly different name, and I trained other programmes before this one, so use ALL my history for each lift.
- "prs": my personal records.

## The plan
Day A — Heavy: Machine Chest Press 4×6–10 · Chest-Supported Row 3×8–10 · Back Squat 3×6–8 · Incline Dumbbell Press 3×8–12 · Lateral Raise 3×12–20 · EZ-Bar Curl 3×8–12 · Overhead Cable Triceps Extension 3×10–15
Day B — Upper-Chest Focus: Incline Bench Press 4×6–10 · Lat Pulldown 3×8–12 · Low Cable Fly 3×12–15 · Seated Leg Curl 3×10–12 · Close Grip Bench Press 3×8–10 · Incline Dumbbell Curl 3×10–12 · Lateral Raise 3×12–20
Day C — Volume / Pump: Dumbbell Bench Press 3×8–12 · Seated Cable Row 3×10–12 · Weighted Dip 3×8–12 · Hammer Curl 3×10–12 · Leg Press 3×10–12 · Rope Pushdown 3×12–15
(If a template's sets or rep ranges in the file differ from this list, follow the file.)

The reps shown are RANGES. I progress with double progression: I add reps within the range each week and add weight once I reach the top. So start each exercise near the bottom of its range, leaving room to progress.

Effort targets for this first week: RPE 7 on the heavy barbell lifts (Back Squat, Incline Bench Press, Close Grip Bench Press) and RPE 8 on everything else. The last set of an exercise may go to RPE 9.

## How to work out each exercise's weight and reps
1. Gather my completed sets with weight > 0 and reps > 0 for that exercise. IGNORE completed sets logged with weight 0 on weighted exercises: in my data that means the weight was never entered. It is missing data, not bodyweight.
2. For each set, estimate the 1RM: weight × (1 + (reps + 10 − RPE) / 30). If the RPE wasn't logged, assume RPE 8. Judge my CURRENT ability from roughly the last 8 weeks of sessions, weighting recent sessions more and ignoring one-off flukes.
3. Choose the reps: about one third of the way up the exercise's range, rounded (for example 6–10 → 7, 8–12 → 9, 10–15 → 12, 12–20 → 15). Use the same reps on every set of the exercise.
4. Target weight = estimated 1RM ÷ (1 + (chosen reps + 10 − targetRPE) / 30).
5. Be conservative, because this is a first ramp-up week on a new programme: go 3–5% lighter than the maths if RPE data was missing. If I haven't trained the lift (or a close variation) for 6+ weeks, go 5–10% lighter; for 3+ months, 10–15% lighter.
6. Exercises with no usable weight data: estimate from my related lifts and my profile — for example Chest-Supported Row from my other rows and pulldowns, Machine Chest Press from my bench and dumbbell presses, Incline Bench Press from flat bench (about 80%), Close Grip Bench Press from bench (about 85%), cable and machine isolation work from typical intermediate strength standards scaled to my bodyweight, age and sex. Aim for about RPE 6–7 and mark the exercise LOW confidence.
7. Round to weights I can actually load: barbell in multiples of 2.5 kg (5 lbs) total; dumbbells in 1–2 kg (2.5–5 lbs) steps per dumbbell; cable and machine to the step size I've used in my history, or 2.5 kg if unknown. Weighted Dip is added weight: use 0 unless my history shows I've added weight.
8. Use the same weight for every set of an exercise, and keep targetSets from the template. Only deviate (lower the weight, or use reps nearer the bottom of the range) if my history clearly shows the estimate would be too hard.

## Reply format — follow exactly
1. First write a SHORT summary (at most 15 lines): how many sessions of history you used, the weight and reps you chose for each main lift with a one-line reason, and which exercises are LOW confidence (no usable data) so I can adjust them in the gym. Don't ask me questions — make the safest assumption and say so.
2. Then give the plan as ONE JSON code block (${FENCE}json … ${FENCE}) and nothing after it.

The JSON must be valid (double quotes, no comments, no trailing commas) and use exactly this shape:

${FENCE}json
{
  "type": "gymtracker-weekly-plan",
  "version": 1,
  "units": "kg",
  "weekStart": "YYYY-MM-DD",
  "summary": "One or two sentences about this week",
  "workouts": [
    {
      "templateId": "abc_dayA",
      "name": "Day A — Heavy",
      "exercises": [
        {
          "exerciseId": "copied exactly from the template in the file",
          "name": "exercise name",
          "sets": [
            { "weight": 60, "reps": 7, "rpe": 8 },
            { "weight": 60, "reps": 7, "rpe": 8 },
            { "weight": 60, "reps": 7, "rpe": 8 },
            { "weight": 60, "reps": 7, "rpe": 9 }
          ],
          "note": "Basis for this weight, e.g. 'HIGH: 3x8 @ 57.5 RPE 8 on 2 Oct, est. 1RM 73' or 'LOW: no weights logged, estimated from bench — adjust in the gym'"
        }
      ]
    }
  ]
}
${FENCE}

Rules for the JSON:
- "units" must equal settings.weightUnit. "weekStart" = the Monday of the week containing the exportedAt date, as YYYY-MM-DD.
- Include exactly three workouts, in order: abc_dayA, abc_dayB, abc_dayC. Use each template's id and name exactly as they appear in the file, and list the exercises in the template's order using its exerciseIds.
- Every set has a numeric "weight" (0 or more), whole-number "reps" (1 or more) and an "rpe". Reps must stay inside the exercise's range (targetReps to targetRepsMax). Numbers only — no units or text inside number fields. List every set individually.
- Start every note with HIGH, MEDIUM or LOW confidence, then the reason.

Here is my backup file:`;
