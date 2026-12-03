"""CellCounter: mark and classify cells on an image by clicking, get them in pandas.

    from ai_widgets.cell_counter import CellCounter
    w = CellCounter(image, labels=["positive", "negative"])
    w                 # pick a label, click a cell to mark it, click a mark to remove it
    w.points_df       # -> DataFrame: x (column), y (row), label
    w.counts          # -> number of marks per label

Written by an AI assistant from the prompt in ai_widgets/README.md.
"""

import pathlib

import anywidget
import numpy as np
import pandas as pd
import traitlets

_STATIC = pathlib.Path(__file__).parent / "static"
_MAX_PIXELS = 16_000_000  # bigger images: downsample first, or use vizarr


class CellCounter(anywidget.AnyWidget):
    _esm = _STATIC / "widget.js"
    _css = _STATIC / "widget.css"

    # Image: Python -> JS, binary, 8-bit grey levels (contrast set in Python).
    _image = traitlets.Bytes(b"").tag(sync=True)
    _rows = traitlets.Int(0).tag(sync=True)
    _cols = traitlets.Int(0).tag(sync=True)

    # Small state: JSON is fine.
    labels = traitlets.List(traitlets.Unicode(), default_value=["cell"]).tag(sync=True)
    active_label = traitlets.Unicode("cell").tag(sync=True)
    points = traitlets.List(traitlets.Dict(), default_value=[]).tag(sync=True)
    radius = traitlets.Int(7).tag(sync=True)    # marker size in screen pixels
    height = traitlets.Int(460).tag(sync=True)  # widget height in screen pixels

    def __init__(self, image, labels=("cell",), contrast=(1, 99.5), **kwargs):
        labels = [str(label) for label in labels]
        if not labels:
            raise ValueError("labels must contain at least one label")
        if len(set(labels)) != len(labels):
            raise ValueError("labels must be unique")
        super().__init__(labels=labels, active_label=labels[0], **kwargs)
        self.set_image(image, contrast)

    # ------------------------------------------------------------ image
    def set_image(self, image, contrast=(1, 99.5)):
        """Show a new 2-D image. `contrast`: the percentiles shown as black and white."""
        image = np.asarray(image)
        if image.ndim != 2:
            raise ValueError(
                f"image must be 2-D (rows, columns), got shape {image.shape}; "
                "for a colour image pass one channel or image.mean(axis=2)"
            )
        if image.size > _MAX_PIXELS:
            raise ValueError(f"image has {image.size:,} pixels (max {_MAX_PIXELS:,}); downsample it first")
        if not np.issubdtype(image.dtype, np.number) or np.issubdtype(image.dtype, np.complexfloating):
            raise ValueError(f"image must contain real numbers, got dtype {image.dtype}")
        low, high = contrast
        if not 0 <= low < high <= 100:
            raise ValueError("contrast must be two percentiles, e.g. (1, 99.5)")
        values = image.astype(np.float64)
        finite = values[np.isfinite(values)]
        if finite.size == 0:
            raise ValueError("image has no finite values")
        black, white = np.percentile(finite, [low, high])
        scaled = (values - black) / (white - black if white > black else 1.0)
        grey = (np.nan_to_num(scaled, nan=0.0).clip(0, 1) * 255).astype(np.uint8)
        self._shape = image.shape
        with self.hold_sync():
            self._rows, self._cols = image.shape
            self._image = grey.tobytes()

    # ----------------------------------------------------------- points
    @traitlets.validate("active_label")
    def _check_active_label(self, proposal):
        if proposal["value"] not in self.labels:
            raise traitlets.TraitError(f"active_label must be one of {self.labels}")
        return proposal["value"]

    @property
    def points_df(self):
        """All marks as a DataFrame: x (column), y (row), label."""
        return pd.DataFrame(self.points, columns=["x", "y", "label"])

    @property
    def counts(self):
        """Number of marks per label (labels with no marks count 0)."""
        counts = self.points_df["label"].value_counts()
        return counts.reindex(self.labels, fill_value=0).rename("count")

    def add_points(self, x, y, label=None):
        """Mark cells at columns x and rows y (arrays of the same length)."""
        label = self.active_label if label is None else str(label)
        if label not in self.labels:
            raise ValueError(f"label must be one of {self.labels}")
        x = np.asarray(x, dtype=np.float64).ravel()
        y = np.asarray(y, dtype=np.float64).ravel()
        if x.size != y.size:
            raise ValueError(f"x has {x.size} values but y has {y.size}")
        rows, cols = self._shape
        inside = (x >= -0.5) & (x <= cols - 0.5) & (y >= -0.5) & (y <= rows - 0.5)
        if not inside.all():
            raise ValueError(f"{(~inside).sum()} points are outside the image ({cols} x {rows})")
        new = [{"x": float(a), "y": float(b), "label": label} for a, b in zip(x, y)]
        # Assign a NEW list: in-place .append() would not sync.
        self.points = self.points + new

    def clear(self, label=None):
        """Remove all marks, or only the marks with one label."""
        self.points = [] if label is None else [p for p in self.points if p["label"] != label]
