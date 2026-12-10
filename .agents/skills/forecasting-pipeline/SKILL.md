---
name: forecasting-pipeline
description: Build and evaluate the demand forecasting service with baselines, LightGBM and time-based backtests.
---
- Input must be long format: unique_id, ds, y. Reject or fill gaps explicitly; never silently.
- Models in order: naive seasonal, statsforecast AutoETS, mlforecast LightGBM (lags 7/14/28, RollingMean 7, dayofweek, month, promo).
- Backtest with time-based cross-validation only.
- A new model is only exposed if it beats the naive baseline on held-out data.
- Return prediction intervals (quantile models) where possible.
- Check any pretrained model license before adding it; no non-commercial licenses.
