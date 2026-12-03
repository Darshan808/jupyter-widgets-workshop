# Widgets written by an AI assistant

Each widget in this folder solves one specific problem that no existing widget
solves. Nobody wrote its JavaScript by hand: an AI coding assistant wrote all
three files from a short prompt plus the rules in
[`prompt_template.md`](prompt_template.md).

You do not need to read the JavaScript to use them. Module 4 shows the prompt,
lists the files, and then imports and uses each widget.

| Widget | Field | Problem it solves | Python out |
|---|---|---|---|
| `RangeLabeler` | Signals (EEG, sensors) | mark artifact or event ranges on a long recording | DataFrame of ranges, boolean mask |
| `PeakPicker` | Spectroscopy | check and correct the peaks `scipy.signal.find_peaks` found | DataFrame of peaks |
| `CellCounter` | Microscopy | check and correct automatic cell detection, two classes | DataFrame of marks, counts per label |

## The prompts

### RangeLabeler

> Make an anywidget that plots a long 1-D signal (up to a few million samples)
> and lets me drag across it to mark time ranges with labels like "artifact".
> Zoom with the wheel. I want the ranges back as a pandas DataFrame and a
> boolean mask.

### PeakPicker

> Make an anywidget that plots a spectrum (x and y arrays) with markers at the
> peaks `scipy.signal.find_peaks` found. I click to add a peak (snap to the
> local maximum), click a marker to remove it, or drag it to move it. Zoom with
> the wheel. I want the peaks back as a pandas DataFrame.

### CellCounter

> Make an anywidget that shows a 2-D microscopy image with the cells my
> detector found. I pick a label ("positive" or "negative", keys 1 to 9 switch),
> click to mark a missed cell, and click a mark to remove it. Zoom with the
> wheel and drag to pan. I want the marks back as a pandas DataFrame and the
> count per label.

## Make your own

1. Create a starter folder: `from workshop.scaffold import new_widget; new_widget("my_tool")`.
2. Fill in [`prompt_template.md`](prompt_template.md) with your problem and send
   it to your assistant. Stuck for an idea? See [`task_ideas.md`](task_ideas.md).
3. Replace the three files in `my_widgets/my_tool/` with the answer, then run the
   two test cells it gives you.
4. If something fails, paste the error message back and ask it to fix that one
   problem.
