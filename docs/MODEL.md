# Model and assumptions

## Network

Each branch is oriented from terminal A to B, or red to black on instruments. The solved potential drop is V(A) − V(B). Passive power is VI. A supplying cell has negative terminal power. A series pack divides the entered total signed emf equally when expanded. Its internal loss is I²r, tracked separately as heat. Cells default to 1.5 V and illustrative real-mode r = 0.2 Ω per cell. The DC supply is ideal.

Wires and closed ideal contacts merge through union-find. A reference node per connected island removes the arbitrary common potential. Modified nodal analysis uses conductance stamps, source constraints and ideal current sensors. The linear solve pivots and checks scaled residuals. A constraint forest avoids redundant unknowns. The circuit is checked against omitted constraints. Inconsistent islands lose their readings. Bridge detection on ideal edges identifies indeterminate currents, including identical parallel ideal cells. KCL recovers unique wire currents. Unconnected voltage probes and unrelated networks remain distinct from zero.

A regulated current supply first tests its voltage limit, then solves at the target current when possible. Multiple simultaneous regulators are handled sequentially. This is a teaching approximation. Zero-resistance slider endpoints are merged. A–W and W–B resistances are xR and (1−x)R. The contact controls the tap position, measured from A.

## Measurements

Voltage sensing is ideal or 10 MΩ. Current sensing uses a zero-volt branch or 0.05 Ω. Auto-range uses a 90% downward threshold, with manual voltage spans of 2, 20 and 200 V, current spans of 2 and 10 A, and decade resistance spans. Small nonzero V and A readings switch to milli-units below 0.2. The ideal voltmeter cannot define a potential between unrelated islands. Real voltage sensing also checks for an existing common reference before adding the input.

Resistance and continuity use a temporary 1 mA test stimulus between tips in the passive network. Connected sources or a nonlinear filament block the test. The measurement includes parallel paths. The threshold is strictly below 30 Ω, with a numerical tolerance at the boundary. Sample resistances are copper 0.02 Ω, graphite 30 Ω, rubber open and mystery 12 Ω. The illustrative meter and branch fuses trip after 0.20 s continuously over rating. HOLD freezes digits. MIN/MAX tracks live samples while enabled.

## Light, heat and fields

The teaching lamp uses fixed resistance and brightness 1 − exp(−1.65 P/Prated). Its default rating is 1.5 W. Filament resistance is Rcold[1 + 0.0045(T−25)] bounded at 2525 °C. The filament uses a lumped thermal mass of 0.0015 J/K and 0.003 W/K cooling. Its glow depends on temperature. No radiation law, burn-out or material transition is simulated.

Thermal steps are 1/60 s with a bounded frame catch-up. Energy uses ΣP Δt. The exact constant-power update for each step solves C dT/dt = P − k(T−25). The heater uses 20 J/K and 0.4 W/K. Pausing freezes time, not circuit edits. Charge markers integrate branch current with a 5 A visual cap and reverse for electron flow only. They travel on external conductors. Their speed is illustrative.

Wire field magnitude in µT is 20 |I|/r with r in cm, outside 0.25 cm. Positive signed current emerges from the cross-section. Compass north follows the resultant including optional 20 µT north background. Long air-core solenoid B ≈ μ₀NI/L. Linked resistance uses copper resistivity 1.68 × 10⁻⁸ Ω m, area 0.1 mm² and 20 mm winding diameter. A bounded illustrative core contribution adds 50,000 tanh(Bair/1000) µT with Bair in µT. External field curves and lifted clips are qualitative. Inductance, switching transients, battery depletion and runtime predictions are outside this DC model.

## Reference trail

Checked against the specified [OpenStax terminal voltage](https://openstax.org/books/college-physics-2e/pages/21-2-electromotive-force-terminal-voltage), [meter connections](https://openstax.org/books/college-physics-2e/pages/21-4-dc-voltmeters-and-ammeters), [NCERT magnetic effects](https://philoid.com/ncert/chapter/jesc112), [current activity](https://cdn.acceleratelearning.com/system/element_files/contents/281833/original/HS_CircuitConstructionKit_DC_INTERACTIVES_PhET.pdf?1629386421), [Fluke quick reference](https://media.fluke.com/113059db-8604-4e55-aad1-b10800c0e6a8_original%20file.pdf), and MDN on [pointer capture](https://developer.mozilla.org/en-US/docs/Web/API/Element/setPointerCapture) and [animation frames](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame). The supplied CLIx guide and NCERT electricity PDF links did not open in the research tool. The interactive PhET link exposed no readable page text. The numerical targets and selected constants come from the build brief. No external simulator code or artwork was imported.
