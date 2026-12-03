# Build, Find, and Ship Interactive Jupyter Widgets with ipywidgets and anywidget

Workshop materials for **SciPy India 2026**

Jupyter widgets turn one-way notebooks into two-way tools: a slider retrains a
model, and a lasso on a plot returns a pandas DataFrame. In this hands-on
workshop you learn how widgets work, build an interactive machine-learning
playground, explore data with jupyter-scatter, tour widgets used in different
fields, write a small custom widget, use larger widgets an AI assistant wrote,
and package a widget so others can `pip install` it.

**Approach: use first, build second.** You do not need to know JavaScript.

## Before the workshop (10 minutes, please do this at home)

You need a laptop with **Python 3.11 or newer** (Windows, macOS, or Linux).

### Option A: pip (recommended)

```bash
git clone https://github.com/darshan808/jupyter-widgets-workshop.git
cd jupyter-widgets-workshop
python -m venv .venv
# Windows:      .venv\Scripts\activate
# macOS/Linux:  source .venv/bin/activate
python -m pip install -r requirements.txt
jupyter lab
```

### Option B: conda or mamba

```bash
conda env create -f environment.yml
conda activate widgets-workshop
jupyter lab
```

### Check your setup

Open **`00_setup_check.ipynb`** and run all cells. You should see a slider and
a green line of text. If not, see [`resources/troubleshooting.md`](resources/troubleshooting.md).

## Schedule (3 hours)

| Time | Notebook | Topic |
|---|---|---|
| 0:00 | [`00_setup_check`](00_setup_check.ipynb) | Welcome and setup check |
| 0:10 | [`01_widget_model`](01_widget_model.ipynb) | How widgets work: synced traits, two-way messages, models and views |
| 0:30 | [`02_ml_playground`](02_ml_playground.ipynb) | Build an interactive ML playground with ipywidgets |
| 1:10 | | Break |
| 1:20 | [`03_widget_ecosystem`](03_widget_ecosystem.ipynb) + [`widgets_by_domain/`](widgets_by_domain/) | jupyter-scatter worked example, then a quick tour of widgets by domain |
| 1:55 | [`04_custom_widget_with_ai`](04_custom_widget_with_ai.ipynb) | Write a small custom widget, then use complex widgets an AI wrote |
| 2:30 | [`05_package_and_publish`](05_package_and_publish.ipynb) | Package, test, and publish a widget |
| 2:50 | | Wrap-up and feedback |

## What is in this repository

```
00_setup_check.ipynb ... 05_package_and_publish.ipynb   the five modules
widgets_by_domain/     Module 3: one short notebook per field (quick tour)
ai_widgets/            Module 4: widgets written by an AI assistant, with their prompts
  range_labeler/         signals: mark labelled time ranges
  peak_picker/           spectroscopy: check and correct detected peaks
  cell_counter/          microscopy: check and correct detected cells
  prompt_template.md     a prompt for writing your own widget with AI
  task_ideas.md          ideas for widgets nobody has written yet
workshop/              helpers used in the notebooks
  scaffold.py            creates a starter widget folder
  packaging.py           turns a widget folder into a package
template/widget-package/   Module 5: package template with tests and a release workflow
my_widgets/            your own widgets go here
resources/             widget catalogue, troubleshooting, next steps
tools/                 instructor tools: run all notebooks, build an offline wheelhouse
```

Every exercise has a **Show solution** box right below it. Try first, then
unfold it.

## Module 3: widgets by domain

| Field | Widget | Notebook | Internet in the browser? |
|---|---|---|---|
| Embeddings | jupyter-scatter | worked example in `03_widget_ecosystem` | No |
| Teaching machine learning | drawdata | [`ml_teaching_drawdata`](widgets_by_domain/ml_teaching_drawdata.ipynb) | No |
| Statistical charts | Altair `JupyterChart` | [`charts_altair`](widgets_by_domain/charts_altair.ipynb) | Yes |
| Geospatial | Lonboard | [`geospatial_lonboard`](widgets_by_domain/geospatial_lonboard.ipynb) | Base map only |
| Astronomy | ipyaladin | [`astronomy_ipyaladin`](widgets_by_domain/astronomy_ipyaladin.ipynb) | Yes |
| Microscopy | vizarr | [`microscopy_vizarr`](widgets_by_domain/microscopy_vizarr.ipynb) | Yes |

## AI assistants

Module 4 uses widgets an AI assistant already wrote, so **you do not need an
assistant in the room**. To write your own afterwards, any assistant works: see
[`ai_widgets/prompt_template.md`](ai_widgets/prompt_template.md).
Open-source option: [jupyter-ai](https://github.com/jupyterlab/jupyter-ai) with
a local open-weight model.

## Licence

Code: BSD 3-Clause. Text: CC BY 4.0. See [`LICENSE`](LICENSE).

## Credits

Built on [Jupyter](https://jupyter.org), [ipywidgets](https://ipywidgets.readthedocs.io),
and [anywidget](https://anywidget.dev) by Trevor Manz, Nezar Abdennur, and Nils Gehlenborg
([SciPy 2024 paper](https://proceedings.scipy.org/articles/NRPV2311)), and on the
widget projects featured in the domain tour. Thank you to their authors.
