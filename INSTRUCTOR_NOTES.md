# Instructor and mentor notes

For Darshan and the mentors. Participants do not need this file.

## Before the event

### Two weeks before (about 5 December)

- [ ] Make the repository public.
- [ ] Email participants the setup instructions (README "Before the workshop").
- [ ] Check the `test-notebooks` GitHub Action is green on Linux, macOS, and Windows.

### One week before

- [ ] Run `python tools/run_all_notebooks.py` on each mentor's laptop.
- [ ] Open every notebook **in JupyterLab** and click through the widgets:
      the automated test cannot drag, click, or lasso. Check especially:
      the lasso in `03` (both views of the scatter plot), drawing in
      `widgets_by_domain/ml_teaching_drawdata`, and in `04` range dragging,
      peak clicking, and cell marking.
- [ ] Test the online notebooks in `widgets_by_domain/` (Altair, Lonboard,
      ipyaladin, vizarr) on a real network. **vizarr is the least tested: if it
      does not render, drop its row from the table in `03`.**
- [ ] Re-run the three prompts in `ai_widgets/README.md` with your own assistant
      once, so you can say honestly what it produced and how long it took.
- [ ] Test once in VS Code and once in Google Colab, so you can answer questions.
- [ ] Build offline wheelhouses: on each OS run `python tools/make_wheelhouse.py`
      (same Python version as most participants, 3.12 recommended).
      Copy `wheelhouse/` to 3 to 4 USB drives.
- [ ] Prepare the feedback form link and put it in `05_package_and_publish.ipynb`.

### On the day, before people arrive

- [ ] Check room Wi-Fi. If it is weak, announce: the Altair, ipyaladin, and
      vizarr notebooks are demo-only.
- [ ] Projector: JupyterLab font size 150% (Settings → Theme → Increase Code Font Size),
      light theme, hide the file browser when showing code.
- [ ] Run `00_setup_check.ipynb` on the presenting laptop.
- [ ] Delete `my_widgets/my_first_widget/` and `packages/` from the demo laptop.

## Mentor roles

- **Mentor 1** stays near the front half of the room; **Mentor 2** the back half.
- During setup (first 10 minutes), mentors walk the room; the presenter waits
  until most green checkmarks are visible.
- During the Module 3 domain tour the presenter shows every notebook quickly.
  Afterwards, when people try one, each mentor "owns" some of them:
  Mentor 1: drawdata and Altair; Mentor 2: Lonboard, ipyaladin, vizarr.
- Sticky notes: participants put a **red** note on the laptop when stuck and a
  **green** one when done with an exercise. Mentors look for red.
- Solutions: every exercise has a **Show solution** box right below it. Say at
  the start: "try first, then unfold it." When you go over an exercise, unfold
  the box on the projector. Nothing to memorise.

## Timing and talking points

The times are targets. If you run late, shorten in this order: the domain tour
(Module 3 part 3: show three notebooks, not five), "Your turn" (Module 4 part 4),
the publish demonstration (Module 5 part 5). Keep all three AI widgets in
Module 4 if you can; if not, do 3a in full and only the "use it" cells of 3b and 3c.

### 0:00 Welcome and setup check (10 min)

- The first cell of `00_setup_check` has the introductions (Darshan, Anuj) and
  the "What to expect" table. Two sentences each, introduce the mentors, read
  the table, then run the setup check.
- Ask: "Who sees a slider and a green line?" Most hands should go up.
- Common fix: widgets show as text, so JupyterLab runs from another environment
  (see `resources/troubleshooting.md`). Do not debug this at the front; a mentor helps.

### 0:10 Module 1: the widget model (20 min)

- Live: drag the slider, read `slider.value`, set it from Python. Then
  `display(slider)` a second time. The "one model, many views" moment is the
  key idea of the whole day; pause on it.
- Show `get_state()`: "this dictionary is what travels over the wire."
- Mention `print` inside callbacks goes to the log console (people hit this later).
- History table: 2 minutes maximum. The story: each step removed friction.
- Exercise: 5 minutes. Solution is three lines.

### 0:30 Module 2: ML playground (40 min)

- Step 1: ask the room to predict what large `gamma` does before they try it.
- Step 2: explain `continuous_update=False` by first showing it with `True`
  on the SVM: the plot lags.
- Step 3: `try/finally` on the button: ask "what happens if training raises?"
- Exercise: 15 minutes. Hint at minute 7: `box.layout.display = "none"`.
- Close with: "None of these controls lets you select points *in* the plot."
  This is the bridge to Module 3.

### 1:10 Break (10 min)

Mentors: help anyone still stuck on setup.

### 1:20 Module 3: discover and combine (35 min)

- Plotly first (it is familiar). Reveal `isinstance(fig, anywidget.AnyWidget)`
  is `True`: "you already use custom widgets; anywidget is the standard."
- jupyter-scatter worked example (15 min): let them lasso before you explain
  (Shift + drag, or the lasso tool in the toolbar). Lasso the area between two
  clusters and show the digit images: the ambiguous ones land well.
- The second view (scatter + panel) updates on every lasso. Then set the
  selection from Python (all 4s): selection works in both directions.
- Exercise (pick digit): 5 minutes. Then the million-point view: just pan and
  zoom, it makes the point by itself.
- The `issubclass` loop: every widget in the tour is an anywidget.
- Domain tour (15 min): about 2 minutes per notebook. For each one say what
  field it is for, run the cells, and show the line that gets the result back
  into Python. Then: "open the one closest to your work and try its task;
  the others are for home."

### 1:55 Module 4: custom widget with AI (35 min)

- Part 1 (2 min): the three workflows that no library covers. This sets up part 3.
- Counter (8 min): read the four JavaScript calls in the table aloud. Show
  `signal`. This is the only JavaScript anyone needs to read today. No
  exercise here: the counter is the whole format.
- Part 3 (20 min), three AI-written widgets. The same rhythm each time, about
  6 minutes each:
  1. read the prompt aloud (it is short on purpose)
  2. run `list_files`: "a few hundred lines of JavaScript; we will not read them"
  3. run the detector, then show the widget with its proposals
  4. correct it by hand: the 520 s burst the detector missed; the 1130 cosmic-ray
     spike, the small 1250 peak, and the 1604 shoulder; missed and wrong cells
  5. run the analysis cell: the corrections land in pandas
- Message: "you describe the tool you need; the AI writes the JavaScript; you
  stay in Python."
- Optional live demo: with `ANYWIDGET_HMR=1`, edit `ai_widgets/range_labeler/static/widget.css`
  (for example a colour) and save: the widget updates without re-running.
- "Your turn" (5 min): most people only pick an idea and fill in the template.
  That is fine; they continue at home.

### 2:30 Module 5: package and publish (20 min)

- Everyone runs the cells with the RangeLabeler (or their own widget).
- "Break it on purpose" is the memorable moment: the relative path works in
  their folder and fails in the installed wheel.
- Publishing: demonstration only. If you have time and network, do a live
  TestPyPI release from your own prepared repository.

### 2:50 Wrap-up (10 min)

- Three sentences: use first (domain tour and catalogue), build second
  (anywidget for small widgets, an AI assistant and the prompt template for
  complex ones), ship it (package template).
- Point to `resources/next_steps.md`. Ask for feedback.

## Known issues and fixes

| Symptom | Cause | Fix |
|---|---|---|
| Widgets show as text, e.g. `IntSlider(value=5)` | JupyterLab runs from another environment | `python -m pip install anywidget ipywidgets` in the server environment, or start `jupyter lab` from the workshop environment |
| ipyaladin error "not a valid celestial object name" | Object names need internet | Use coordinates (the notebook already does) |
| Altair, ipyaladin, or vizarr widget blank | No internet in the browser | Expected offline; show it on the projector instead |
| jupyter-scatter: dragging pans instead of lassoing | Lasso needs Shift | Hold Shift while dragging, or pick the lasso tool in the toolbar |
| CellCounter: a click adds no mark | The click was on the black bars beside the image | Click on the image itself |
| `print` inside a callback shows nothing | Output goes to the log console | Use an `Output` widget (Module 1) |
| HMR does not reload | `%env ANYWIDGET_HMR=1` ran after anywidget was imported | Restart the kernel, run the first cell first |
| Module 5 build error "Backend 'hatchling.build' is not available" | `hatchling` missing | `pip install hatchling` |
| Module 4 scaffold says "already exists" | Cell was run before | Expected; files are kept |
