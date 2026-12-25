<div align="center">

# GeoNDC Monitor

**A climate and air-quality dashboard for all 54 African countries**

<img alt="JavaScript" src="https://img.shields.io/badge/JavaScript-F7DF1E?style=flat-square&logo=javascript&logoColor=black">
<img alt="HTML5" src="https://img.shields.io/badge/HTML5-E34F26?style=flat-square&logo=html5&logoColor=white">
<img alt="CSS3" src="https://img.shields.io/badge/CSS3-1572B6?style=flat-square&logo=css&logoColor=white">
<img alt="Leaflet" src="https://img.shields.io/badge/Leaflet-199900?style=flat-square&logo=leaflet&logoColor=white">
<img alt="Python" src="https://img.shields.io/badge/Python-3776AB?style=flat-square&logo=python&logoColor=white">

[Live site](https://danielh325.github.io/geondc/) · [Portfolio](https://danielh325.github.io/eunchan/)

<img src="docs/preview.png" alt="GeoNDC Monitor dashboard with a map of Africa" width="100%">

</div>

## Overview

Built for the **Teens in AI challenge**. GeoNDC Monitor shows how African countries are doing on climate goals and air quality. A separate script experiments with flagging unusual pollution readings.

## Highlights

- **Interactive map** of 54 countries, grouped by region.
- **Country charts** for climate and NDC (Nationally Determined Contribution) indicators.
- **NO₂ anomaly experiment** with a LightGBM classifier.

## How it works

The dashboard is plain JavaScript with Leaflet for the map and Chart.js for the charts. The anomaly model (`train_anomaly_model.py`):

1. Estimates expected NO₂ from temperature, humidity, wind, precipitation, cloud cover and wet or dry season.
2. Labels a reading as anomalous when it is more than 25% above expected, or is a pollution spike.
3. Trains a **LightGBM** classifier and prints a classification report and confusion matrix.

## Tech stack

JavaScript · HTML5 · CSS3 · Leaflet · Chart.js · Python · LightGBM · scikit-learn · NumPy · pandas

## Getting started

```bash
git clone https://github.com/danielh325/Teens-in-AI-challenge.git
cd Teens-in-AI-challenge
python3 -m http.server 8000   # open http://localhost:8000
```

To train the anomaly model:

```bash
pip install lightgbm scikit-learn pandas
python train_anomaly_model.py
```

## Project structure

```
index.html, style.css     the dashboard
appML.js                  country data, map, charts and the AI tab
app.js                    theme settings
train_anomaly_model.py    NO₂ anomaly model
```

## Limitations

- The anomaly model **does not work yet**. It scores 94% accuracy by calling every reading normal, and misses all 88 anomalies in the test set. It needs class weighting or a lower threshold.
- It is trained on **synthetic data**. The next step is real NO₂ measurements from Sentinel-5P or OpenAQ.

---

<div align="center">

**Eunchan (Daniel) Hwang** · BME + CS at Duke

[Portfolio](https://danielh325.github.io/eunchan/) · [GitHub](https://github.com/danielh325) · [LinkedIn](https://www.linkedin.com/in/eunchan-hwang) · [Google Scholar](https://scholar.google.com/citations?user=YrZVmdQAAAAJ) · [Email](mailto:eunchan.hwang@duke.edu)

</div>
