# How the maths works

All of it is in [`src/core.js`](../src/core.js). A course total is 100 marks.

## What a course still needs

You have `got` marks out of the first `of`. The remaining marks are `rest = 100 - of`.
To reach a grade that starts at `min`:

    needed = min - curve - got

- `needed <= 0`: the grade is secured.
- `needed > rest`: the grade is out of reach.
- Otherwise you need `needed` of `rest`. Its **share** is `needed / rest`.

The number shown is rounded up to a tenth, so following it never leaves you just short.

## GPA

    semester   = sum(hours x points) / sum(hours)
    cumulative = (previous hours x previous GPA + sum(hours x points)) / (previous hours + hours)

Courses with zero credit hours don't count. Repeated courses are treated as new ones,
because universities differ on how a repeat replaces the old grade.

## The easiest way to a goal

Many sets of targets can reach the same GPA. The planner picks one with two rules, in order:

1. **Keep the hardest ask as small as possible.** The peak is the largest share needed in
   any course. A plan that needs 80% everywhere beats one that needs 98% in one course and
   60% in the rest, because the 98% is where plans fail.
2. **Then ask for the fewest marks in total.** Several plans can have the same peak.

Limits it respects:

- No course is planned below the lowest grade you accept. By default that is the lowest
  passing grade, so it never suggests failing a course to save effort elsewhere. On some scales
  a failing grade still earns points, such as FD at Middle East Technical University. Those scales
  name their lowest passing grade in `pass`.
- A locked course keeps its target, unless that grade is out of reach.

### Steps

1. For every course, list the grades that are still reachable, with their points, marks and share.
2. If the best reachable grades together fall short of the goal, stop and return them. That is
   the highest GPA still possible.
3. Go through the shares from small to large. The first one that leaves every course an option
   and enough points in total is the peak.
4. Using only grades within the peak, find the fewest marks that collect enough points. This is
   dynamic programming over grade points: after each course it keeps the cheapest way to reach
   every points total, and totals above the goal count as the goal.

A dozen courses take milliseconds. The tests compare the planner with an exhaustive search on
hundreds of random semesters, on both the 4 and the 5 point scale.

## The semesters after this one

With `H` hours finished at a GPA of `g`, taking `L` hours each semester at an average of `a`:

    after n semesters = (H x g + n x L x a) / (H + n x L)
    semesters to goal = H x (goal - g) / (L x (a - goal)), rounded up

The average has to be above the goal. At exactly the goal the GPA gets closer for ever and never
arrives. `H` and `g` include this semester's targets.

## What it doesn't know

- How hard a mark is to get. A mark in one course counts the same as a mark in another.
- How a curve will turn out. You can enter a guess for each course.
- Rules on honours, warnings, repeats and pass/fail courses. Check your university's regulation.
