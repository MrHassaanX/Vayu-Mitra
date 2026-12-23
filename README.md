# Vayu Mitra

VayuMitra is an air-quality observatory with browser-based predictions and a measured archive. The application uses 9,357 rows from the supplied labeled UCI field study.

## Run locally

Use Node.js 22.18 or newer.

```sh
npm ci
npm run dev
```

Use `npm test` to verify inference against scikit-learn reference cases. Use `npm run build` for TypeScript checks and a production build. Use `npm run preview` to serve the build locally. The generated model assets are included in the static site.

## What each section does

| Section | What to show |
| --- | --- |
| Overview | The number of fitted pollutant targets and recorded hours. The rotatable NASA globe provides geographic context. The archive contains no station coordinates for mapping measurements. |
| Predict | Load an archived hour or enter sensor, weather, and local-hour inputs. Run the model to compare five estimates and the three pattern probabilities against the baseline. The probability marks track the baseline for each class. |
| Archive | Choose a pollutant and its held-out period or the full campaign. Scrub the recorded hours and compare measured values with estimates on the evaluation dates. Use the selected hour in Predict. |
| Patterns | Select a cluster label to see its record count and the medians of its available reference concentrations. |
| Model checks | Inspect chronological test periods, accuracy, macro-F1, MAE, RMSE, and R². Review the largest absolute residuals for a pollutant and load any of those inputs into Predict. |
| Records | Filter all recorded hours, open the original quantities and sensor inputs, and download the filtered records as CSV. |

## Interactive views

- **Walk through this prediction** opens Astra. Use the arrows to move between weather, breathing, park plants, precautions and a hypothetical day of sustained exposure. The sky and haze are illustrations. Low shows a star field, Moderate shows only bright stars and High hides the stars. Actual visibility also depends on particles, clouds and city lights that the models do not measure.
- **Beyond the air** sits below the archive chart. It compares the latest submitted estimate with available measurements for the same pollutant. Select **Use hour in Predict** to change the scenario from the timeline. Archive ranks are descriptive, not health or ecosystem thresholds.

## Suggested two-minute demo

1. Open **Predict** and choose **Load NMHC study hour**. Show the measured and estimated NMHC concentrations.
2. Select **Test +10% NMHC sensor signal**. Compare the estimate to the baseline. The intervention edits a sensor input while the remaining readings stay fixed.
3. Select **Simulate CO sensor dropout** to show classifier imputation and the missing-input behavior of the concentration models.
4. Open **Archive**, select **NMHC**, and show historical measured-versus-estimated values. Open **Model checks** to explain the shorter NMHC test period and review one large residual.
5. End in **Records** by selecting **NMHC** and **Measured values only**, then inspect or export an original reading.

## Model and data boundaries

- The uploaded classifier predicts the team's Low, Moderate, and High cluster labels. Its 1,872-hour test split is chronological.
- The uploaded Ridge pipelines estimate CO (mg/m³), NO₂ (µg/m³), and NOₓ (ppb). They use the preceding-hour branch when an adjacent hour and its measurements exist.
- The supplemental sensor-only Ridge models estimate NMHC and benzene (µg/m³). The earliest 80% of usable NMHC rows fit the model, and the remaining 178 usable rows form its test set. Benzene uses the original late holdout and omits S2 because its archive mapping to benzene is almost deterministic.
- O₃ is a raw sensor input. The supplied data has no reference ozone concentrations. The site estimates the entered hour and presents archive-derived patterns. Future forecasting, a live feed, and official AQI require separate data and validation.
- Regression metrics use hours with both measurements and estimates. The domain indicator reports individual inputs outside the central 98% of the original training sensor ranges.

### Refreshing the model assets

The browser evaluates numeric parameters exported from the project artifacts and the two supplemental models. Use Python only when refreshing those assets from the project-owned files.

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r scripts/model-requirements.txt
.\.venv\Scripts\python.exe scripts/export_models.py
npm test
```

### Data and imagery

Historical measurements are adapted from Saverio De Vito's [UCI Air Quality dataset](https://archive.ics.uci.edu/dataset/360/air%20quality). The repository lists [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) and describes the dataset's research context. The project retains the supplied hours and derived labels and converts missing-value markers to empty readings.

The globe uses [NASA's Blue Marble mosaic](https://science.nasa.gov/svs/blue-marble-a-seamless-image-mosaic-of-the-earth-wms/) and [NASA's Earth at Night mosaic](https://science.nasa.gov/svs/earth-at-night-wms/).

