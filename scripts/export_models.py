"""Export the project models, fit two supplemental targets, and score chronological holdouts."""
import json
import pickle
import warnings
from pathlib import Path

import numpy as np
import pandas as pd
import sklearn
from sklearn.exceptions import InconsistentVersionWarning
from sklearn.metrics import accuracy_score, f1_score, mean_absolute_error, r2_score, root_mean_squared_error
from sklearn.linear_model import Ridge
from sklearn.model_selection import TimeSeriesSplit
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import PolynomialFeatures, StandardScaler

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "public" / "model-data"
SENSORS = ["PT08.S1(CO)", "PT08.S2(NMHC)", "PT08.S3(NOx)", "PT08.S4(NO2)", "PT08.S5(O3)"]
WEATHER = ["T", "RH", "AH"]
INPUTS = SENSORS + WEATHER
ORIGINAL_TARGETS = {"co": "CO(GT)", "no2": "NO2(GT)", "nox": "NOx(GT)"}
TARGETS = {**ORIGINAL_TARGETS, "nmhc": "NMHC(GT)", "benzene": "C6H6(GT)"}
CLASS_COLUMNS = [feature for feature in INPUTS if feature != SENSORS[1]]
SPLIT_START = 7485

# The two artifacts contain only these NumPy reconstruction types and fitted estimators.
ALLOWED_GLOBALS = {
    ("builtins", "slice"),
    ("numpy", "dtype"),
    ("numpy", "ndarray"),
    ("numpy._core.multiarray", "_reconstruct"),
    ("numpy._core.multiarray", "scalar"),
    ("numpy._core._multiarray_umath", "log1p"),
    ("sklearn.pipeline", "Pipeline"),
    ("sklearn.compose._column_transformer", "ColumnTransformer"),
    ("sklearn.preprocessing._function_transformer", "FunctionTransformer"),
    ("sklearn.preprocessing._data", "StandardScaler"),
    ("sklearn.preprocessing._label", "LabelEncoder"),
    ("sklearn.preprocessing._polynomial", "PolynomialFeatures"),
    ("sklearn.impute._base", "SimpleImputer"),
    ("sklearn.discriminant_analysis", "LinearDiscriminantAnalysis"),
    ("sklearn.linear_model._ridge", "Ridge"),
}


class ProjectModelUnpickler(pickle.Unpickler):
    def find_class(self, module, name):
        if (module, name) not in ALLOWED_GLOBALS:
            raise pickle.UnpicklingError(f"Unexpected reference in project model: {module}.{name}")
        return super().find_class(module, name)


def load_model(name):
    with (ROOT / name).open("rb") as stream, warnings.catch_warnings():
        warnings.simplefilter("error", InconsistentVersionWarning)
        return ProjectModelUnpickler(stream).load()


def ordered_features(frame, keys):
    features = frame[keys].copy()
    angle = frame["Timestamp"].dt.hour * (2 * np.pi / 24)
    features["HourSin"] = np.sin(angle)
    features["HourCos"] = np.cos(angle)
    return features


def regression_features(frame, base, target):
    features = base.copy()
    previous_hour = frame["Timestamp"].diff() == pd.Timedelta(hours=1)
    features["Previous"] = frame[target].shift(1).where(previous_hour)
    for key in INPUTS:
        features[f"{key}_change"] = frame[key].diff()
    return features


def export_ridge(model):
    scale, features, ridge = (model.named_steps[key] for key in ("scale", "features", "ridge"))
    return {
        "features": model.feature_names_in_.tolist(),
        "mean": scale.mean_.tolist(),
        "scale": scale.scale_.tolist(),
        "powers": features.powers_.tolist(),
        "coefficients": ridge.coef_.tolist(),
        "intercept": float(ridge.intercept_),
    }


def export_classifier(model, encoder):
    columns, missing, scaling, classifier = (
        model.named_steps[key] for key in ("columns", "missing", "scaling", "classifier")
    )
    _, transform, sensors = columns.transformers_[0]
    _, _, other = columns.transformers_[1]
    if transform.func is not np.log1p or classifier.coef_.shape[0] < 3:
        raise ValueError("Expected the notebook's log1p and multiclass LDA pipeline.")
    return {
        "features": list(sensors) + list(other),
        "logFeatures": list(sensors),
        "median": missing.statistics_.tolist(),
        "mean": scaling.mean_.tolist(),
        "scale": scaling.scale_.tolist(),
        "coefficients": classifier.coef_.tolist(),
        "intercept": classifier.intercept_.tolist(),
        "classes": encoder.inverse_transform(classifier.classes_).tolist(),
    }


def make_ridge(degree, alpha):
    return Pipeline([
        ("scale", StandardScaler()),
        ("features", PolynomialFeatures(degree=degree, include_bias=False)),
        ("ridge", Ridge(alpha=alpha)),
    ])


def fit_extension(features, values, train_indices):
    X, y = features.loc[train_indices], values.loc[train_indices]
    scores = []
    for degree in (1, 2):
        for alpha in (1, 10, 100, 500):
            errors = []
            for train, validate in TimeSeriesSplit(n_splits=4).split(X):
                model = make_ridge(degree, alpha).fit(X.iloc[train], y.iloc[train])
                errors.append(root_mean_squared_error(y.iloc[validate], model.predict(X.iloc[validate]).clip(min=0)))
            scores.append((np.mean(errors), degree, alpha))
    _, degree, alpha = min(scores)
    return make_ridge(degree, alpha).fit(X, y)


def date_at(frame, index):
    return frame.loc[index, "Timestamp"].isoformat(timespec="minutes")


def estimate(frame, base_features, archive_models):
    outputs = {}
    metrics = {}
    exports = {}
    for name, target in TARGETS.items():
        coverage = None
        first_test, last_test = SPLIT_START, len(frame) - 1
        if name in ORIGINAL_TARGETS:
            models = archive_models["models"][target]
            unit, origin = archive_models["units"][target], "uploaded"
        else:
            # Avoid leaning on a nearly deterministic S2-to-benzene mapping in this archive.
            extension_features = base_features.drop(columns=[SENSORS[1]]) if name == "benzene" else base_features
            available = frame.index[frame[target].notna() & extension_features.notna().all(axis=1)]
            if name == "nmhc":
                boundary = int(len(available) * .8)
                train_indices = available[:boundary]
                first_test, last_test = int(available[boundary]), int(available[-1])
                measured_indices = frame.index[frame[target].notna()]
                coverage = [date_at(frame, measured_indices[0]), date_at(frame, measured_indices[-1])]
            else:
                train_indices = available[available < SPLIT_START]
            models = {"basic": fit_extension(extension_features, frame[target], train_indices)}
            unit, origin = "µg/m³", "supplemental"

        recent_features = regression_features(frame, base_features, target)
        predictions = {}
        for method, features in (("basic", base_features), ("recent", recent_features)):
            values = pd.Series(np.nan, index=frame.index)
            if method in models:
                selected = features[models[method].feature_names_in_]
                valid = selected.notna().all(axis=1)
                values.loc[valid] = models[method].predict(selected.loc[valid]).clip(min=0)
            predictions[method] = values
        final = predictions["recent"].fillna(predictions["basic"])
        valid = (frame.index >= first_test) & (frame.index <= last_test) & frame[target].notna() & final.notna()
        actual = frame.loc[valid, target]
        predicted = final.loc[valid]
        metrics[name] = {
            "count": len(actual),
            "recentCount": int((valid & predictions["recent"].notna()).sum()),
            "mae": mean_absolute_error(actual, predicted),
            "rmse": root_mean_squared_error(actual, predicted),
            "r2": r2_score(actual, predicted),
        }
        exports[name] = {
            "unit": unit, "origin": origin, "coverage": coverage,
            "evaluation": [first_test, last_test],
            "basic": export_ridge(models["basic"]),
            "recent": export_ridge(models["recent"]) if "recent" in models else None,
        }
        outputs[name] = (predictions["basic"], predictions["recent"], final)
    return metrics, exports, outputs


def optional_number(value):
    return None if pd.isna(value) else float(value)


def write_json(path, value):
    path.write_text(json.dumps(value, separators=(",", ":"), allow_nan=False) + "\n", encoding="utf-8")


def main():
    if sklearn.__version__ != "1.7.2":
        raise RuntimeError("Install scripts/model-requirements.txt before exporting.")
    classification = load_model("VayuMitra.pkl")
    regression = load_model("VayuMitra_Regression.pkl")
    frame = pd.read_csv(ROOT / "VayuMitra_Labeled.csv", na_values=[-200])
    frame["Timestamp"] = pd.to_datetime(frame["Date"] + " " + frame["Time"], format="%d/%m/%Y %H:%M:%S")
    expected_split = ["train"] * 5614 + ["validation"] * 1871 + ["test"] * 1872
    if frame["Split"].tolist() != expected_split or not frame["Timestamp"].is_monotonic_increasing or not frame["Timestamp"].is_unique:
        raise ValueError("The chronological split does not match the project notebooks.")

    inputs = ordered_features(frame, INPUTS)
    class_features = ordered_features(frame, CLASS_COLUMNS)
    class_features["SensorMissing"] = class_features[SENSORS[0]].isna().astype(int)
    probabilities = classification["model"].predict_proba(class_features.iloc[SPLIT_START:])
    encoder = classification["encoder"]
    labels = encoder.inverse_transform(classification["model"].predict(class_features.iloc[SPLIT_START:]))
    true_labels = frame["PollutionPattern"].iloc[SPLIT_START:]
    regression_metrics, regression_exports, estimates = estimate(frame, inputs, regression)
    bounds = frame.loc[frame["Split"].eq("train"), INPUTS].quantile([.01, .99])
    payload = {
        "version": 2,
        "sklearn": sklearn.__version__,
        "classifier": export_classifier(classification["model"], encoder),
        "regression": regression_exports,
        "ranges": {key: bounds[key].tolist() for key in INPUTS},
        "metrics": {
            "classification": {
                "evaluation": [SPLIT_START, len(frame) - 1],
                "count": len(labels),
                "accuracy": accuracy_score(true_labels, labels),
                "macroF1": f1_score(true_labels, labels, average="macro"),
            },
            "regression": regression_metrics,
        },
    }
    rows = []
    for _, row in frame.iterrows():
        rows.append([
            row["Timestamp"].isoformat(timespec="minutes"),
            *[optional_number(row[key]) for key in INPUTS],
            *[optional_number(row[target]) for target in TARGETS.values()],
            row["PollutionPattern"],
            row["Split"],
        ])

    def reference(index):
        offset = index - SPLIT_START
        return {
            "index": index,
            "label": labels[offset] if offset >= 0 else None,
            "probabilities": probabilities[offset].tolist() if offset >= 0 else None,
            "outputs": {
                key: {
                    "basic": optional_number(series[0].iloc[index]),
                    "recent": optional_number(series[1].iloc[index]),
                    "value": optional_number(series[2].iloc[index]),
                }
                for key, series in estimates.items()
            },
        }

    # Cover each fallback path as well as regularly spaced examples.
    examples = set(range(SPLIT_START, len(frame), 37)) | {len(frame) - 1}
    first_nmhc, last_nmhc = regression_exports["nmhc"]["evaluation"]
    examples.update(range(first_nmhc, last_nmhc + 1, 7))
    for basic, recent, final in estimates.values():
        for mask in (basic.isna(), basic.notna() & recent.isna(), recent.notna()):
            examples.update((SPLIT_START + mask.iloc[SPLIT_START:].to_numpy().nonzero()[0][:4]).tolist())
    OUTPUT.mkdir(parents=True, exist_ok=True)
    write_json(OUTPUT / "models.json", payload)
    write_json(OUTPUT / "archive.json", {"version": 2, "features": INPUTS, "targets": list(TARGETS), "rows": rows})
    write_json(ROOT / "scripts" / "model-reference.json", [reference(example) for example in sorted(examples)])
    print(f"Exported {len(rows)} recorded hours, {len(TARGETS)} pollutant models, and {len(labels)} classifier test hours.")
    print(json.dumps(payload["metrics"], indent=2))


if __name__ == "__main__":
    main()

