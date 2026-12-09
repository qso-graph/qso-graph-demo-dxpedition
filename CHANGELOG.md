# Changelog

## [Unreleased]

### Security

- Locked dependencies updated with `npm audit fix`: 9 advisories (1 critical in `cross-spawn`, 8 moderate including `next` 16.0.0–16.4.4) resolved; `npm audit` reports none.

### Fixed

- Predictions page: the 3Y0K comparison now shows whether predictions track observed SNR — Pearson correlation and RMSE against predicting the mean, per source, computed from the page's own data. IONIS-AI V22-gamma shows no skill on these paths (RBN r −0.05; PSK Reporter r −0.18). VOACAP is compared by correlation only, since its SNR assumes its own transmit power and antennas; its bias columns are removed. Claims built on mean bias alone ("within 0.2 dB", "tracks observed SNR within a few dB", "ML models can generalize") are corrected, and the model's training data is stated correctly (38.8 million rows, 205,621 parameters).
