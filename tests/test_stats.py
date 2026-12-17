import numpy as np
import pytest

from core.stats import histogram, regression, statistic


@pytest.mark.parametrize(
    ("name", "value"),
    [
        ("mean", 3),
        ("median", 2.5),
        ("var", 6.5),
        ("stdev", np.sqrt(6.5)),
        ("min", 0),
        ("max", 7),
    ],
)
def test_stats(name, value):
    assert statistic(name, [0, 2, 3, 7]) == pytest.approx(value)


def test_histogram():
    data = [1, 2, 2, 4, 7, 9]
    assert histogram(data, 2) == [[1, 5, 4], [5, 9, 2]]
    assert sum(n for _, _, n in histogram(data)) == len(data)


def test_linear_fit():
    assert regression([-1, 0, 2], [3, 1, -3]) == pytest.approx(
        {"slope": -2, "intercept": 1, "r2": 1}
    )
    assert regression([1, 2, 3, 4], [2, 3, 3, 4])["r2"] == pytest.approx(0.9)
    assert regression([1, 2], [0, 0])["r2"] is None


@pytest.mark.parametrize("values", [[], [np.nan], [1, np.inf], [[1, 2]]])
def test_bad_data(values):
    with pytest.raises(ValueError):
        statistic("mean", values)


def test_degenerate_regression_and_bad_bins():
    with pytest.raises(ValueError):
        regression([2, 2], [3, 4])
    with pytest.raises(ValueError):
        regression([1, 2], [4])
    for n in (0, -3, 1000, 2.5):
        with pytest.raises(ValueError):
            histogram([1, 2], n)
