# Camera coach

MediaPipe Pose Landmarker (lite) runs in the browser. No frame leaves the device; a browser test checks that no outside request is made while the camera runs.

**How a set is judged.** Points are smoothed, joint angles feed one state machine per movement, and a repetition counts only when it passes every state in order. A correction needs to hold for several frames, shows one at a time, and waits before repeating.

| State | Meaning |
| --- | --- |
| green | good position |
| yellow | adjust, with one instruction such as «راجع توازن الكتفين» |
| red | stop and reset |
| grey | not judging, with the reason: too dark, out of frame, side hidden, more than one person |

Colour always comes with words.

**What it does not know**

- It sees joints, not the kettlebell, the rope or the grip. It cannot tell load, rope turns, double-unders or grip width.
- From the side it cannot judge knees caving in; from the front it cannot judge back angle.
- It does not measure force, pain or injury risk.

**What was checked.** Rules are tested with a synthetic moving figure: counts, partial reps, noise, missing points and wrong viewpoint. The live screen runs with a fake camera.

**What was not.** Accuracy on a real person. Before trusting the thresholds: film ten sets per movement with consent, count by hand, compare total and clean reps, and record the error here. Until then the count can be corrected by hand in every report.
