# GeoNDC Monitor — African Climate Intelligence Platform (Teens in AI)

A web dashboard built for the **Teens in AI challenge**. It tracks climate and air-quality indicators across **all 54 African countries** and flags unusual pollution readings with a machine-learning anomaly detector.

## What it does
- **Interactive map** (Leaflet) of African countries, grouped by region.
- **Charts** (Chart.js) of country-level climate and NDC (Nationally Determined Contribution) indicators.
- **NO₂ anomaly detection** (`lightgbm.py`):
  - Models expected NO₂ from temperature, humidity, wind, precipitation, cloud cover and wet/dry season.
  - Labels a reading as anomalous when it is more than 25% above expected, or when it is a pollution spike.
  - Trains a **LightGBM** classifier and reports a classification report and confusion matrix.

## Tech stack
JavaScript · HTML/CSS · Leaflet · Chart.js · Python · LightGBM · scikit-learn · NumPy/pandas

## Run
```bash
python3 -m http.server 8000   # open http://localhost:8000
pip install lightgbm scikit-learn pandas && python lightgbm.py
```

## Limitations
The anomaly model is trained on **synthetic data**. The monthly weather baselines are realistic, but the readings are generated. The next step would be to connect it to Sentinel-5P or OpenAQ NO₂ measurements.
