import PredictionScatter from "@/components/PredictionScatter";
import predictions from "@/data/3y0k/predictions.json";
import { BAND_NAMES, BAND_COLORS } from "@/lib/bands";
import type { Prediction } from "@/lib/types";

// Pearson correlation of two equal-length series.
function pearson(x: number[], y: number[]): number {
  const n = x.length;
  const mx = x.reduce((a, b) => a + b, 0) / n;
  const my = y.reduce((a, b) => a + b, 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) {
    sxy += (x[i] - mx) * (y[i] - my);
    sxx += (x[i] - mx) ** 2;
    syy += (y[i] - my) ** 2;
  }
  return sxy / Math.sqrt(sxx * syy);
}

const rms = (e: number[]) => Math.sqrt(e.reduce((a, b) => a + b * b, 0) / e.length);

// How well predictions track observations for one source: correlation, RMSE, and the RMSE of
// simply predicting the mean every time, which a model with skill has to beat. VOACAP is
// compared by correlation only: its SNR assumes its own transmit power and antennas.
function skill(rows: Prediction[]) {
  const obs = rows.map((d) => d.observed_snr);
  const pred = rows.map((d) => d.predicted_snr_db);
  const mean = obs.reduce((a, b) => a + b, 0) / obs.length;
  const v = rows.filter((d) => d.voacap_snr != null && d.voacap_snr > -100);
  return {
    n: rows.length,
    r: pearson(obs, pred),
    rmse: rms(pred.map((p, i) => p - obs[i])),
    meanRmse: rms(obs.map((o) => o - mean)),
    voacapR: pearson(v.map((d) => d.observed_snr), v.map((d) => d.voacap_snr as number)),
  };
}

export default function PredictionsPage() {
  const data = predictions as Prediction[];

  const rbn = data.filter((d) => d.source === "RBN");
  const pskr = data.filter((d) => d.source === "PSKR");
  const quiet = rbn.filter((d) => d.kp < 2);
  const storm = rbn.filter((d) => d.kp >= 4);
  const overridden = data.filter((d) => d.overridden);
  const sources = [
    { name: "RBN", note: "the source family V22-gamma was trained on; only the region is new", s: skill(rbn) },
    { name: "PSK Reporter", note: "a source never used in training, so source and paths both change", s: skill(pskr) },
  ];

  // dB-scale storm comparison (3-way with VOACAP)
  const quietDb = {
    obs: quiet.reduce((s, d) => s + d.observed_snr, 0) / (quiet.length || 1),
    ionis: quiet.reduce((s, d) => s + d.predicted_snr_db, 0) / (quiet.length || 1),
    voacap: quiet.filter(d => d.voacap_snr != null).reduce((s, d) => s + (d.voacap_snr ?? 0), 0) / (quiet.filter(d => d.voacap_snr != null).length || 1),
  };
  const stormDb = {
    obs: storm.reduce((s, d) => s + d.observed_snr, 0) / (storm.length || 1),
    ionis: storm.reduce((s, d) => s + d.predicted_snr_db, 0) / (storm.length || 1),
    voacap: storm.filter(d => d.voacap_snr != null).reduce((s, d) => s + (d.voacap_snr ?? 0), 0) / (storm.filter(d => d.voacap_snr != null).length || 1),
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-100">
          Predictions vs Observations
        </h1>
        <p className="text-slate-500 mt-1">
          IONIS-AI V22-gamma model predictions against {data.length.toLocaleString()}{" "}
          observed signatures from 3Y0K Bouvet Island
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <StatBox label="Total Predictions" value={data.length.toLocaleString()} />
        <StatBox label="RBN Paths" value={rbn.length.toLocaleString()} />
        <StatBox label="PSKR Paths" value={pskr.length.toLocaleString()} />
        <StatBox
          label="Physics Overrides"
          value={overridden.length.toString()}
          detail="Night/high-band closure"
        />
      </div>

      <PredictionScatter data={data} />

      <div className="card">
        <h3 className="text-sm font-medium text-slate-400 mb-4">
          Does the Model Track Observed SNR?
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-slate-500 text-left border-b border-slate-700">
                <th className="pb-2 pr-4">Source</th>
                <th className="pb-2 pr-4 text-right">Paths</th>
                <th className="pb-2 pr-4 text-right">IONIS-AI Pearson</th>
                <th className="pb-2 pr-4 text-right">IONIS-AI RMSE</th>
                <th className="pb-2 pr-4 text-right">RMSE, predicting the mean</th>
                <th className="pb-2 pr-4 text-right">VOACAP Pearson</th>
              </tr>
            </thead>
            <tbody>
              {sources.map(({ name, s }) => (
                <tr key={name} className="border-b border-slate-800">
                  <td className="py-2 pr-4 text-slate-200">{name}</td>
                  <td className="py-2 pr-4 text-right text-slate-400">{s.n.toLocaleString()}</td>
                  <td className="py-2 pr-4 text-right text-slate-300">{s.r >= 0 ? "+" : ""}{s.r.toFixed(2)}</td>
                  <td className="py-2 pr-4 text-right text-slate-300">{s.rmse.toFixed(1)} dB</td>
                  <td className="py-2 pr-4 text-right text-slate-300">{s.meanRmse.toFixed(1)} dB</td>
                  <td className="py-2 pr-4 text-right text-slate-300">{s.voacapR >= 0 ? "+" : ""}{s.voacapR.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-slate-500 mt-3">
          This is the first out-of-sample test of IONIS-AI V22-gamma: after its training, in a
          region with no training data. On both sources its predictions don&apos;t correlate with
          observed SNR, and its RMSE is worse than simply predicting the mean every time, so it
          shows no skill here. {sources.map(({ name, note }) => `${name}: ${note}.`).join(" ")}{" "}
          The RBN sample is small, so treat it as indicative. VOACAP is compared by correlation
          only, because its SNR assumes its own transmit power and antennas; its circuit-failure
          flags (below &minus;100 dB) are excluded.
        </p>
      </div>

      <div className="card">
        <h3 className="text-sm font-medium text-slate-400 mb-4">
          Mean SNR by Geomagnetic Condition (RBN, dB)
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-slate-500 text-left border-b border-slate-700">
                <th className="pb-2 pr-4">Condition</th>
                <th className="pb-2 pr-4 text-right">Paths</th>
                <th className="pb-2 pr-4 text-right">Observed</th>
                <th className="pb-2 pr-4 text-right">IONIS-AI</th>
                <th className="pb-2 pr-4 text-right">VOACAP</th>
                <th className="pb-2 pr-4 text-right">IONIS-AI Bias</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-slate-800">
                <td className="py-2 pr-4 text-slate-300">
                  Quiet (Kp &lt; 2)
                </td>
                <td className="py-2 pr-4 text-right text-slate-400">
                  {quiet.length}
                </td>
                <td className="py-2 pr-4 text-right text-slate-300">
                  {quietDb.obs.toFixed(1)} dB
                </td>
                <td className="py-2 pr-4 text-right text-slate-300">
                  {quietDb.ionis.toFixed(1)} dB
                </td>
                <td className="py-2 pr-4 text-right text-slate-300">
                  {quietDb.voacap.toFixed(1)} dB
                </td>
                <td className="py-2 pr-4 text-right text-slate-300">
                  {(quietDb.ionis - quietDb.obs) >= 0 ? "+" : ""}{(quietDb.ionis - quietDb.obs).toFixed(1)}
                </td>
              </tr>
              <tr className="border-b border-slate-800">
                <td className="py-2 pr-4 text-slate-300">
                  Storm (Kp &ge; 4)
                </td>
                <td className="py-2 pr-4 text-right text-slate-400">
                  {storm.length}
                </td>
                <td className="py-2 pr-4 text-right text-slate-300">
                  {stormDb.obs.toFixed(1)} dB
                </td>
                <td className="py-2 pr-4 text-right text-slate-300">
                  {stormDb.ionis.toFixed(1)} dB
                </td>
                <td className="py-2 pr-4 text-right text-slate-300">
                  {stormDb.voacap.toFixed(1)} dB
                </td>
                <td className="py-2 pr-4 text-right text-slate-300">
                  {(stormDb.ionis - stormDb.obs) >= 0 ? "+" : ""}{(stormDb.ionis - stormDb.obs).toFixed(1)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-xs text-slate-500 mt-3">
          Means only. A mean close to the observed mean (small bias) doesn&apos;t
          show the model tracks individual paths; see the correlation above.
          During the Kp 6.0 storm, observed SNR dropped from 19.3 to 12.4 dB.
          VOACAP uses monthly-median coefficients and can&apos;t respond to
          real-time Kp; its mean is shown for reference, not as a comparable
          bias.
        </p>
        <p className="text-xs text-slate-500 mt-2">
          <strong className="text-slate-400">Note:</strong> Storm sample is
          anecdotal (n=14), not statistically significant.
        </p>
        <p className="text-xs text-slate-500 mt-2">
          <strong className="text-slate-400">On RMSE:</strong> IONIS-AI&apos;s
          RMSE is shown above against predicting the mean. VOACAP&apos;s isn&apos;t,
          because its SNR is on its own scale and 811 circuit-failure flags
          (&lt; &minus;100 dB) dominate it.
        </p>
      </div>

      <div className="card">
        <h3 className="text-sm font-medium text-slate-400 mb-4">
          Mean SNR by Band (RBN)
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-slate-500 text-left border-b border-slate-700">
                <th className="pb-2 pr-4">Band</th>
                <th className="pb-2 pr-4 text-right">Paths</th>
                <th className="pb-2 pr-4 text-right">Observed</th>
                <th className="pb-2 pr-4 text-right">IONIS-AI</th>
                <th className="pb-2 pr-4 text-right">VOACAP</th>
                <th className="pb-2 pr-4 text-right">IONIS-AI Bias</th>
              </tr>
            </thead>
            <tbody>
              {[102, 103, 105, 106, 107, 108, 109, 110, 111]
                .map((b) => {
                  const bd = rbn.filter((d) => d.band === b && d.voacap_snr !== null);
                  if (bd.length === 0) return null;
                  const obsM = bd.reduce((s, d) => s + d.observed_snr, 0) / bd.length;
                  const ionisM = bd.reduce((s, d) => s + d.predicted_snr_db, 0) / bd.length;
                  const voacapM = bd.reduce((s, d) => s + (d.voacap_snr ?? 0), 0) / bd.length;
                  const ionisBias = ionisM - obsM;
                  return (
                    <tr key={b} className="border-b border-slate-800">
                      <td className="py-2 pr-4">
                        <span className="flex items-center gap-2">
                          <span
                            className="w-3 h-3 rounded-full inline-block"
                            style={{ backgroundColor: BAND_COLORS[b] }}
                          />
                          <span className="text-slate-200">{BAND_NAMES[b]}</span>
                        </span>
                      </td>
                      <td className="py-2 pr-4 text-right text-slate-400">{bd.length}</td>
                      <td className="py-2 pr-4 text-right text-slate-300">{obsM.toFixed(1)} dB</td>
                      <td className="py-2 pr-4 text-right text-slate-300">{ionisM.toFixed(1)} dB</td>
                      <td className="py-2 pr-4 text-right text-slate-300">{voacapM.toFixed(1)} dB</td>
                      <td className="py-2 pr-4 text-right text-slate-300">
                        {ionisBias >= 0 ? "+" : ""}{ionisBias.toFixed(1)}
                      </td>
                    </tr>
                  );
                })
                .filter(Boolean)}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-slate-500 mt-3">
          IONIS-AI V22-gamma (205,621 parameters, trained on 38.8 million rows
          sampled from WSPR, contest and DXpedition data) and VOACAP (NTIA/ITS
          deterministic engine, CCIR semi-empirical coefficients). Neither
          system was tuned for Bouvet Island paths. Means and bias only; see the
          correlation table for how well predictions track individual paths.
        </p>
      </div>

      <div className="card">
        <h3 className="text-sm font-medium text-slate-400 mb-4">
          Per-Band Prediction Summary (RBN)
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-slate-500 text-left border-b border-slate-700">
                <th className="pb-2 pr-4">Band</th>
                <th className="pb-2 pr-4 text-right">Paths</th>
                <th className="pb-2 pr-4 text-right">Obs Mean</th>
                <th className="pb-2 pr-4 text-right">Pred Mean</th>
                <th className="pb-2 pr-4 text-right">Bias</th>
              </tr>
            </thead>
            <tbody>
              {[102, 103, 105, 106, 107, 108, 109, 110, 111]
                .map((b) => {
                  const bdata = rbn.filter((d) => d.band === b);
                  if (bdata.length === 0) return null;
                  const obsM =
                    bdata.reduce((s, d) => s + d.observed_sigma, 0) /
                    bdata.length;
                  const predM =
                    bdata.reduce((s, d) => s + d.predicted_sigma, 0) /
                    bdata.length;
                  const bias = predM - obsM;
                  return (
                    <tr key={b} className="border-b border-slate-800">
                      <td className="py-2 pr-4">
                        <span className="flex items-center gap-2">
                          <span
                            className="w-3 h-3 rounded-full inline-block"
                            style={{ backgroundColor: BAND_COLORS[b] }}
                          />
                          <span className="text-slate-200">
                            {BAND_NAMES[b]}
                          </span>
                        </span>
                      </td>
                      <td className="py-2 pr-4 text-right text-slate-400">
                        {bdata.length}
                      </td>
                      <td className="py-2 pr-4 text-right text-slate-300">
                        {obsM.toFixed(2)}&#963;
                      </td>
                      <td className="py-2 pr-4 text-right text-slate-300">
                        {predM.toFixed(2)}&#963;
                      </td>
                      <td
                        className={`py-2 pr-4 text-right ${
                          Math.abs(bias) < 0.2
                            ? "text-emerald-400"
                            : Math.abs(bias) < 0.5
                            ? "text-amber-400"
                            : "text-red-400"
                        }`}
                      >
                        {bias >= 0 ? "+" : ""}
                        {bias.toFixed(2)}&#963;
                      </td>
                    </tr>
                  );
                })
                .filter(Boolean)}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-slate-500 mt-3">
          Bias color: green (&lt;0.2&#963;), amber (0.2-0.5&#963;), red
          (&gt;0.5&#963;). JD04 has near-zero coverage in training data —
          this is the model&apos;s hardest test.
        </p>
      </div>

      <div className="card border-amber-900/50">
        <h3 className="text-lg font-semibold text-slate-100 mb-4">
          Analysis Summary
        </h3>
        <div className="text-sm text-slate-400 space-y-3">
          <p>
            This comparison tests two independent HF propagation prediction
            systems against real observations from Bouvet Island &mdash; a
            location that neither system was specifically designed or tuned for.
          </p>
          <p>
            <strong className="text-slate-200">VOACAP</strong> is the
            industry-standard HF prediction engine, developed by NTIA/ITS in
            the 1980s and trusted by broadcasters, military planners, and radio
            amateurs for four decades. It is a deterministic ray-tracing
            framework using semi-empirical ionospheric coefficients (CCIR/URSI)
            derived from decades of ionosonde measurements to predict
            monthly-median circuit performance.
          </p>
          <p>
            <strong className="text-slate-200">IONIS-AI V22-gamma</strong> is a
            neural network (205,621 parameters) trained on 38.8 million rows
            sampled from WSPR, DXpedition and contest data. It learns from
            observed data rather than from ionospheric models.
          </p>
          <p>
            Bouvet Island at 54&deg;S presents a genuine blind test for both
            systems. VOACAP&apos;s ionospheric coefficients have sparse
            coverage at extreme southern latitudes, and IONIS-AI had virtually
            zero training data from grid JD04.
          </p>
          <p className="text-slate-300">
            IONIS-AI V22-gamma shows no skill on these paths: its predictions
            don&apos;t correlate with observed SNR, and its error is larger than
            predicting the mean every time. Its average bias on RBN is small
            (&minus;1.9 dB), but an average near the observed average doesn&apos;t
            mean individual paths are predicted well. VOACAP&apos;s predictions
            correlate better on the PSK Reporter paths.
          </p>
          <p>
            VOACAP remains an essential tool and the foundation the HF
            prediction field is built on. This test shows that a data-driven
            model trained without data near a path doesn&apos;t carry over to it:
            V22-gamma fits the paths it was trained on, not new ones. That is
            the problem the next IONIS-AI model is being designed to address,
            and this dataset is one of the tests it will be scored on.
          </p>
          <p className="text-slate-500 mt-3 border-t border-slate-700 pt-3">
            <strong className="text-slate-400">Survivorship bias:</strong>{" "}
            These comparisons evaluate prediction accuracy <em>given that a
            path was observed</em>. Paths that did not propagate are not
            captured by RBN or PSKR, creating inherent survivorship bias.
            VOACAP&apos;s circuit failure predictions (&lt; &minus;100 dB)
            may be correct for unobserved paths. Training overlap: 1,426
            WSPR spots from JD04 of 10.8 billion (0.00001%) &mdash;
            a near-blind test for IONIS-AI.
          </p>
        </div>
      </div>

      <div className="card">
        <h3 className="text-sm font-medium text-slate-400 mb-2">
          About These Predictions
        </h3>
        <div className="text-sm text-slate-500 space-y-2">
          <p>
            IONIS-AI V22-gamma predictions generated from the DXpedition
            signature dataset using the production checkpoint. VOACAP
            predictions generated by voacapl (v16.1207W) with CCIR
            coefficients, Method 30 (complete system performance), and
            const17 antenna model. Both systems received identical inputs:
            path geometry, frequency, and smoothed sunspot number.
          </p>
          <p>
            All data and code used in this comparison are publicly available.
            The 3Y0K dataset is on{" "}
            <a
              href="https://sourceforge.net/projects/ionis-ai/"
              className="text-slate-400 hover:text-slate-300 underline"
              target="_blank"
              rel="noopener noreferrer"
            >
              SourceForge
            </a>
            .
          </p>
        </div>
      </div>
    </div>
  );
}

function StatBox({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail?: string;
}) {
  return (
    <div className="card">
      <p className="text-xs text-slate-500 uppercase tracking-wider">{label}</p>
      <p className="text-lg font-semibold text-slate-100 mt-1">{value}</p>
      {detail && <p className="text-xs text-slate-500 mt-0.5">{detail}</p>}
    </div>
  );
}
