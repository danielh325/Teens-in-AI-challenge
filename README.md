<div align="center">

# GeoNDC Monitor

**Climate pledges, emissions and live air quality for 54 African countries**

<img alt="JavaScript" src="https://img.shields.io/badge/JavaScript-F7DF1E?style=flat-square&logo=javascript&logoColor=black">
<img alt="HTML5" src="https://img.shields.io/badge/HTML5-E34F26?style=flat-square&logo=html5&logoColor=white">
<img alt="CSS3" src="https://img.shields.io/badge/CSS3-1572B6?style=flat-square&logo=css&logoColor=white">
<img alt="Python" src="https://img.shields.io/badge/Python-3776AB?style=flat-square&logo=python&logoColor=white">

[Live site](https://danielh325.github.io/geondc/) · [Portfolio](https://danielh325.github.io/eunchan/)

<img src="docs/preview.png" alt="GeoNDC Monitor overview: key figures, a map of Africa and a ranked table of countries" width="100%">

</div>

## Overview

Built for the **Teens in AI challenge** and redesigned as a public-service site for people who work on climate policy. It puts each country's Paris Agreement pledge next to its emissions, energy, forests and air quality. Every figure comes from a public source. It is a student project, not a government service.

## Highlights

- **Overview** with 13 indicators on a map and in a sortable table, filtered by African Union region.
- **Country profiles** with the latest climate pledge, key figures, rank in Africa and charts since 2000.
- **Live air quality** for every capital, compared with the World Health Organization guidelines.
- **Reports**: print a profile or save it as PDF, and download any table as CSV.
- **Accessible**: works by keyboard, and the table carries everything the map shows.

## How it works

| Source | What it provides | How it loads |
|---|---|---|
| [World Bank](https://data.worldbank.org/) | Emissions, energy, forests, yearly air quality | Saved copy first. The overview checks for a newer release, and country pages fetch live |
| [Climate Watch](https://www.climatewatchdata.org/) | Climate pledges (NDCs) | Saved copy first. Country pages fetch live |
| [Open-Meteo](https://open-meteo.com/en/docs/air-quality-api), Copernicus CAMS | PM2.5 and NO₂ at each capital | Always live |

The browser calls these APIs directly, so there is no server and no API key. If one of them is down, the page says so and shows the saved copy where there is one.

## Tech stack

JavaScript modules · SVG · HTML5 · CSS3 · Node.js (data scripts and tests) · Python and LightGBM (separate experiment)

## Getting started

```bash
git clone https://github.com/danielh325/Teens-in-AI-challenge.git
cd Teens-in-AI-challenge
python3 -m http.server 8000   # open http://localhost:8000
```

```bash
npm test       # check the data code and the saved copy
npm run data   # refresh the saved copy
```

## Project structure

```
index.html, style.css     page shell and design
js/                       pages, charts and data sources
data/                     saved figures and the map
scripts/                  build the saved figures and the map
tests/                    data tests
train_anomaly_model.py    separate NO₂ experiment
```

## Limitations

- Live air quality is **modelled** on a grid of about 45 km. It does not replace a monitoring station.
- The World Bank publishes no emissions for South Sudan, and some series end in 2021 or 2023. Each figure shows its year.
- The saved copy changes only when `npm run data` is run and committed.
- `train_anomaly_model.py` **does not work yet** and does not feed the site. It is trained on synthetic data and misses all 88 anomalies in its test set.

---

<div align="center">

**Eunchan (Daniel) Hwang** · BME + CS at Duke

[Portfolio](https://danielh325.github.io/eunchan/) · [GitHub](https://github.com/danielh325) · [LinkedIn](https://www.linkedin.com/in/eunchan-hwang) · [Google Scholar](https://scholar.google.com/citations?user=YrZVmdQAAAAJ) · [Email](mailto:eunchan.hwang@duke.edu)

</div>
