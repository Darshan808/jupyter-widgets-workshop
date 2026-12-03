"""PeakPicker: check and correct the peaks of a spectrum by clicking, get them in pandas.

    from ai_widgets.peak_picker import PeakPicker
    w = PeakPicker(x, y, peaks=x[found], x_label="Raman shift (cm⁻¹)")
    w                # click to add a peak, click a marker to remove it, drag to move
    w.peaks_df       # -> DataFrame: x, y, sample (position in the x and y arrays)

Written by an AI assistant from the prompt in ai_widgets/README.md.
"""

import pathlib

import anywidget
import numpy as np
import pandas as pd
import traitlets

_STATIC = pathlib.Path(__file__).parent / "static"


class PeakPicker(anywidget.AnyWidget):
    _esm = _STATIC / "widget.js"
    _css = _STATIC / "widget.css"

    # Spectrum: Python -> JS, binary (fast even for 100,000s of points).
    _x = traitlets.Bytes(b"").tag(sync=True)  # float64, sorted increasing
    _y = traitlets.Bytes(b"").tag(sync=True)  # float32

    # Small state: JSON is fine.
    peaks = traitlets.List(traitlets.Float(), default_value=[]).tag(sync=True)
    snap = traitlets.Int(6).tag(sync=True)  # a click snaps to the highest point within this many pixels
    x_label = traitlets.Unicode("").tag(sync=True)
    height = traitlets.Int(260).tag(sync=True)

    def __init__(self, x, y, peaks=(), x_label="", **kwargs):
        super().__init__(x_label=str(x_label), **kwargs)
        self.set_spectrum(x, y)
        self.add_peaks(peaks)

    # --------------------------------------------------------- spectrum
    def set_spectrum(self, x, y):
        """Replace the plotted spectrum. Keeps existing peaks."""
        x = np.asarray(x, dtype=np.float64).ravel()
        y = np.asarray(y, dtype=np.float64).ravel()
        if x.size != y.size:
            raise ValueError(f"x has {x.size} points but y has {y.size}")
        if x.size < 3:
            raise ValueError("the spectrum needs at least 3 points")
        if not np.all(np.isfinite(x)):
            raise ValueError("x must not contain NaN or infinite values")
        if np.any(np.diff(x) <= 0):
            raise ValueError("x must be strictly increasing; sort first: order = np.argsort(x)")
        self._spectrum = (x, y)
        with self.hold_sync():
            self._x = x.tobytes()
            self._y = y.astype(np.float32).tobytes()

    # ------------------------------------------------------------ peaks
    def _nearest_sample(self, values):
        x = self._spectrum[0]
        values = np.asarray(values, dtype=np.float64).ravel()
        right = np.clip(np.searchsorted(x, values), 1, x.size - 1)
        left = right - 1
        return np.where(values - x[left] <= x[right] - values, left, right)

    @property
    def peaks_df(self):
        """All peaks as a DataFrame sorted by x: x, y, sample."""
        x, y = self._spectrum
        sample = self._nearest_sample(sorted(self.peaks))
        return pd.DataFrame({"x": x[sample], "y": y[sample], "sample": sample})

    def add_peaks(self, xs):
        """Add peaks at these x positions (each moves to the nearest data point)."""
        xs = np.asarray(xs, dtype=np.float64).ravel()
        if xs.size == 0:
            return
        if not np.all(np.isfinite(xs)):
            raise ValueError("peak positions must be finite numbers")
        x = self._spectrum[0]
        new = {float(v) for v in x[self._nearest_sample(xs)]}
        # Assign a NEW list: in-place .append() would not sync.
        self.peaks = sorted(set(self.peaks) | new)

    def clear(self):
        """Remove all peaks."""
        self.peaks = []
