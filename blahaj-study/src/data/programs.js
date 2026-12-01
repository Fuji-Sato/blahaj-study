// Program / track presets → starter courses. Each course holds concept cards (with LaTeX),
// a formula vault, and worked practice problems. Created through the normal studyService
// calls, so they work unchanged with Supabase. Problem answers are hand-checked.
const r = String.raw;

const welcome = (programLabel, tip) => ({
  title: 'hii from Blåhaj ( ˙꒳˙ )',
  pinned: true,
  content: [
    `I made you some ${programLabel} starter courses~ change or delete anything you like!`,
    '',
    '• Concepts: notes + flashcards. Star the important ones, and use “Exam Cram” to drill what you’re still learning.',
    '• Formulas: your formula vault. Math renders nicely, e.g. $\\sigma = \\frac{My}{I}$',
    '• Problems: practice problems with hints and step-by-step solutions.',
    '• Games: Feed the Shark, Memory Match, and Gate Swim. Every right answer = a snack for my wardrobe ♡',
    '• Chat with me anytime! I can quiz you on your cards and formulas~',
    '',
    `psst~ ${tip}`,
  ].join('\n'),
});

export const PROGRAMS = [
  {
    id: 'civil',
    label: 'Civil Engineering',
    emoji: '🏗️',
    blurb: 'Structures, mechanics of materials, geotech, fluids',
    subjectExample: 'Reinforced Concrete Design',
    classExample: 'CE 311 Structural Analysis',
    courseSuggestions: ['Structural Analysis', 'Mechanics of Materials', 'Geotechnical Engineering', 'Fluid Mechanics', 'Hydraulics', 'Reinforced Concrete Design', 'Surveying', 'Transportation Engineering'],
    placeholder: { front: 'e.g. Section modulus', back: r`$S = \frac{I}{c}$. Links bending moment to max bending stress: $\sigma = \frac{M}{S}$` },
    courses: [
      {
        name: 'Mechanics of Materials',
        emoji: '🧱',
        notes: [welcome('Civil Engineering', 'sketch the free-body diagram before writing any equation~ most mistakes start there!')],
        cards: [
          { front: 'Normal Stress', back: r`Internal force per unit area: $\sigma = \frac{P}{A}$.` },
          { front: 'Normal Strain', back: r`Deformation per unit original length: $\varepsilon = \frac{\delta}{L}$ (dimensionless).` },
          { front: 'Poisson’s Ratio', back: r`$\nu = -\varepsilon_{\text{lateral}} / \varepsilon_{\text{axial}}$. About 0.3 for steel and 0.15–0.20 for concrete.` },
          { front: 'Moment of Inertia (Area)', back: r`$I = \int y^2\,dA$. A section’s resistance to bending; larger $I$ means less deflection.` },
          { front: 'Neutral Axis', back: 'The line in a bent beam’s cross-section where bending stress and strain are zero.' },
        ],
        formulas: [
          { title: 'Flexure Formula', latex: r`\sigma = \frac{My}{I}`, pinned: true, variables: r`\sigma: bending stress at distance y
M: internal bending moment
y: distance from the neutral axis
I: moment of inertia of the section`, notes: 'Max stress at the outer fiber: use y = c.' },
          { title: 'Normal Stress', latex: r`\sigma = \frac{P}{A}`, variables: r`P: axial force
A: cross-sectional area` },
          { title: 'Hooke’s Law', latex: r`\sigma = E\,\varepsilon`, variables: r`E: modulus of elasticity
\varepsilon: normal strain` },
          { title: 'Axial Deformation', latex: r`\delta = \frac{PL}{AE}`, variables: r`\delta: elongation
L: member length
A: area, E: modulus of elasticity` },
          { title: 'Rectangle Moment of Inertia', latex: r`I = \frac{b h^3}{12}`, variables: r`b: width
h: depth (perpendicular to the bending axis)` },
        ],
        problems: [
          {
            title: 'Stress & elongation of a steel rod',
            given: r`Axial tension $P = 50\ \text{kN}$
Diameter $d = 20\ \text{mm}$
Length $L = 2\ \text{m}$, $E = 200\ \text{GPa}$`,
            prompt: 'Find the normal stress and the elongation of the rod.',
            hint: r`$\sigma = \frac{P}{A}$ and $\delta = \frac{PL}{AE}$`,
            solution: r`$A = \frac{\pi d^2}{4} = \frac{\pi (20)^2}{4} = 314.16\ \text{mm}^2$
$\sigma = \frac{P}{A} = \frac{50\,000}{314.16} = 159.2\ \text{MPa}$
$\delta = \frac{PL}{AE} = \frac{(50\,000)(2000)}{(314.16)(200\,000)} = 1.59\ \text{mm}$`,
            answer: r`$\sigma \approx 159.2\ \text{MPa}$, $\delta \approx 1.59\ \text{mm}$`,
          },
          {
            title: 'Max bending stress, rectangular beam',
            given: r`Bending moment $M = 30\ \text{kN}\cdot\text{m}$
Section $b = 200\ \text{mm}$, $h = 400\ \text{mm}$`,
            prompt: 'Find the maximum bending stress.',
            hint: r`$\sigma = \frac{Mc}{I}$ with $I = \frac{bh^3}{12}$ and $c = \frac{h}{2}$`,
            solution: r`$I = \frac{(200)(400)^3}{12} = 1.067 \times 10^{9}\ \text{mm}^4$
$c = \frac{h}{2} = 200\ \text{mm}$
$\sigma = \frac{(30 \times 10^{6})(200)}{1.067 \times 10^{9}} = 5.63\ \text{MPa}$`,
            answer: r`$\sigma_{\max} \approx 5.63\ \text{MPa}$`,
          },
        ],
      },
      {
        name: 'Structural Analysis',
        emoji: '🏗️',
        cards: [
          { front: 'Static Determinacy', back: r`A structure is statically determinate when equilibrium alone ($\sum F_x = 0,\ \sum F_y = 0,\ \sum M = 0$) gives all reactions and internal forces.` },
          { front: 'Free-Body Diagram', back: 'A sketch of a body isolated from its supports, showing every external force and reaction.' },
          { front: 'Influence Line', back: 'A graph of a response (reaction, shear, or moment) at one point as a unit load moves across the structure.' },
          { front: 'Factor of Safety', back: r`$FS = \frac{\text{failure load}}{\text{allowable load}}$. Larger means more margin.` },
        ],
        formulas: [
          { title: 'Equilibrium (2D)', latex: r`\sum F_x = 0,\quad \sum F_y = 0,\quad \sum M = 0`, pinned: true, variables: 'F: forces along x and y\nM: moments about any point' },
          { title: 'Simply Supported Beam, UDL (max moment)', latex: r`M_{\max} = \frac{wL^2}{8}`, variables: r`w: load per unit length
L: span`, notes: 'Occurs at midspan.' },
          { title: 'Simply Supported Beam, Center Load', latex: r`M_{\max} = \frac{PL}{4}`, variables: 'P: point load at midspan\nL: span' },
          { title: 'Max Deflection, SS Beam with UDL', latex: r`\Delta_{\max} = \frac{5wL^4}{384EI}`, variables: r`w: load per unit length
E: modulus of elasticity
I: moment of inertia` },
        ],
        problems: [
          {
            title: 'Reactions & max moment under a UDL',
            given: r`Simply supported beam, span $L = 6\ \text{m}$
Uniform load $w = 10\ \text{kN/m}$ over the full span`,
            prompt: 'Find the support reactions and the maximum bending moment.',
            hint: r`$R = \frac{wL}{2}$ and $M_{\max} = \frac{wL^2}{8}$`,
            solution: r`Total load $W = wL = (10)(6) = 60\ \text{kN}$
By symmetry, $R_A = R_B = \frac{60}{2} = 30\ \text{kN}$
$M_{\max}$ at midspan $= \frac{wL^2}{8} = \frac{(10)(6)^2}{8} = 45\ \text{kN}\cdot\text{m}$`,
            answer: r`$R_A = R_B = 30\ \text{kN}$, $M_{\max} = 45\ \text{kN}\cdot\text{m}$`,
          },
        ],
      },
      {
        name: 'Geotechnical Engineering',
        emoji: '⛰️',
        cards: [
          { front: 'Effective Stress', back: r`$\sigma' = \sigma - u$ (Terzaghi): total stress minus pore water pressure. It controls soil strength and settlement.` },
          { front: 'Void Ratio', back: r`$e = \frac{V_v}{V_s}$: volume of voids over volume of solids.` },
          { front: 'Consolidation', back: 'Gradual decrease in soil volume as pore water is squeezed out under sustained load.' },
          { front: 'Atterberg Limits', back: 'Water contents (shrinkage, plastic, liquid limits) marking the boundaries between the states of fine-grained soil.' },
        ],
        formulas: [
          { title: 'Effective Stress', latex: r`\sigma' = \sigma - u`, pinned: true, variables: r`\sigma': effective stress
\sigma: total stress
u: pore water pressure` },
          { title: 'Pore Water Pressure', latex: r`u = \gamma_w h_w`, variables: r`\gamma_w: unit weight of water (9.81 kN/m³)
h_w: depth below the water table` },
          { title: 'Porosity from Void Ratio', latex: r`n = \frac{e}{1 + e}`, variables: 'n: porosity\ne: void ratio' },
          { title: 'Unit Weight of Soil', latex: r`\gamma = \frac{(G_s + S e)\,\gamma_w}{1 + e}`, variables: r`G_s: specific gravity of solids
S: degree of saturation
e: void ratio` },
        ],
        problems: [
          {
            title: 'Effective stress at depth',
            given: r`Saturated clay, $\gamma_{\text{sat}} = 19\ \text{kN/m}^3$
Water table at the ground surface
Depth $z = 5\ \text{m}$, $\gamma_w = 9.81\ \text{kN/m}^3$`,
            prompt: 'Find the total stress, pore water pressure, and effective stress at 5 m.',
            hint: r`$\sigma = \gamma_{\text{sat}} z$, $u = \gamma_w z$, then $\sigma' = \sigma - u$`,
            solution: r`$\sigma = \gamma_{\text{sat}} z = (19)(5) = 95\ \text{kPa}$
$u = \gamma_w z = (9.81)(5) = 49.05\ \text{kPa}$
$\sigma' = 95 - 49.05 = 45.95\ \text{kPa}$`,
            answer: r`$\sigma' \approx 45.95\ \text{kPa}$`,
          },
        ],
      },
      {
        name: 'Fluid Mechanics',
        emoji: '🌊',
        cards: [
          { front: 'Hydrostatic Pressure', back: r`Pressure in a fluid at rest grows linearly with depth: $p = \gamma h$.` },
          { front: 'Continuity Equation', back: r`For incompressible flow, discharge is constant: $Q = A_1 V_1 = A_2 V_2$.` },
          { front: 'Reynolds Number', back: r`$Re = \frac{\rho V D}{\mu}$: inertial vs. viscous forces. Pipe flow is usually laminar below about 2000.` },
          { front: 'Bernoulli’s Equation', back: 'Energy conservation along a streamline for steady, incompressible, frictionless flow.' },
        ],
        formulas: [
          { title: 'Bernoulli’s Equation', latex: r`\frac{p_1}{\gamma} + \frac{V_1^2}{2g} + z_1 = \frac{p_2}{\gamma} + \frac{V_2^2}{2g} + z_2`, pinned: true, variables: r`p: pressure
V: velocity
z: elevation head
\gamma: unit weight of fluid` },
          { title: 'Hydrostatic Pressure', latex: r`p = \gamma h = \rho g h`, variables: 'h: depth below the free surface' },
          { title: 'Continuity', latex: r`Q = A_1 V_1 = A_2 V_2`, variables: 'Q: discharge (m³/s)\nA: flow area\nV: mean velocity' },
          { title: 'Reynolds Number', latex: r`Re = \frac{\rho V D}{\mu} = \frac{V D}{\nu}`, variables: r`\rho: density
\mu: dynamic viscosity
\nu: kinematic viscosity
D: pipe diameter` },
        ],
        problems: [
          {
            title: 'Velocities in a narrowing pipe',
            given: r`Discharge $Q = 0.05\ \text{m}^3/\text{s}$
Pipe narrows from $D_1 = 200\ \text{mm}$ to $D_2 = 100\ \text{mm}$`,
            prompt: r`Find the velocities $V_1$ and $V_2$.`,
            hint: r`$V = \frac{Q}{A}$ with $A = \frac{\pi D^2}{4}$`,
            solution: r`$A_1 = \frac{\pi (0.2)^2}{4} = 0.03142\ \text{m}^2$, so $V_1 = \frac{0.05}{0.03142} = 1.59\ \text{m/s}$
$A_2 = \frac{\pi (0.1)^2}{4} = 0.007854\ \text{m}^2$, so $V_2 = \frac{0.05}{0.007854} = 6.37\ \text{m/s}$`,
            answer: r`$V_1 \approx 1.59\ \text{m/s}$, $V_2 \approx 6.37\ \text{m/s}$`,
          },
        ],
      },
    ],
  },
  {
    id: 'electrical',
    label: 'Electronics / Electrical Eng',
    emoji: '🔌',
    blurb: 'Circuits, electronics, signals, power',
    subjectExample: 'Electronics 1',
    classExample: 'EE 201 Circuit Analysis',
    courseSuggestions: ['Circuit Analysis', 'Electronics 1', 'Signals & Systems', 'Electromagnetics', 'Digital Logic', 'Power Systems'],
    placeholder: { front: 'e.g. Norton’s theorem', back: 'A linear network can be replaced by a current source in parallel with a resistance.' },
    courses: [
      {
        name: 'Circuit Analysis',
        emoji: '🔌',
        notes: [welcome('Electronics / Electrical', 'label every node voltage and current direction first~ KCL and KVL get so much easier!')],
        cards: [
          { front: 'Ohm’s Law', back: r`$V = IR$. Voltage across a resistor equals current times resistance.` },
          { front: 'Kirchhoff’s Current Law (KCL)', back: 'The sum of currents entering a node equals the sum leaving it.' },
          { front: 'Kirchhoff’s Voltage Law (KVL)', back: r`The sum of voltages around any closed loop is zero: $\sum V = 0$.` },
          { front: 'Thevenin’s Theorem', back: r`A linear two-terminal network can be replaced by $V_{th}$ in series with $R_{th}$.` },
          { front: 'Silicon Diode Forward Voltage', back: 'About 0.7 V across a conducting silicon PN junction.' },
        ],
        formulas: [
          { title: 'Ohm’s Law', latex: r`V = IR`, pinned: true, variables: 'V: voltage (V)\nI: current (A)\nR: resistance (Ω)' },
          { title: 'Power', latex: r`P = VI = I^2 R = \frac{V^2}{R}`, variables: 'P: power (W)' },
          { title: 'Series Resistance', latex: r`R_{eq} = R_1 + R_2 + \cdots` },
          { title: 'Parallel Resistance', latex: r`\frac{1}{R_{eq}} = \frac{1}{R_1} + \frac{1}{R_2} + \cdots` },
          { title: 'Capacitive Reactance', latex: r`X_C = \frac{1}{2\pi f C}`, variables: 'f: frequency (Hz)\nC: capacitance (F)' },
        ],
        problems: [
          {
            title: 'Series circuit current & voltage',
            given: r`Source $V_s = 12\ \text{V}$
$R_1 = 4\ \text{k}\Omega$ and $R_2 = 2\ \text{k}\Omega$ in series`,
            prompt: r`Find the current and the voltage across $R_2$.`,
            hint: r`$R_{eq} = R_1 + R_2$, then $I = \frac{V_s}{R_{eq}}$`,
            solution: r`$R_{eq} = 4 + 2 = 6\ \text{k}\Omega$
$I = \frac{12}{6000} = 2\ \text{mA}$
$V_{R_2} = I R_2 = (2\ \text{mA})(2\ \text{k}\Omega) = 4\ \text{V}$`,
            answer: r`$I = 2\ \text{mA}$, $V_{R_2} = 4\ \text{V}$`,
          },
        ],
      },
    ],
  },
  {
    id: 'cs',
    label: 'Computer Science',
    emoji: '💻',
    blurb: 'Programming, data structures, algorithms',
    subjectExample: 'Discrete Mathematics',
    classExample: 'CS 102 Data Structures',
    courseSuggestions: ['Data Structures & Algorithms', 'Discrete Mathematics', 'Object-Oriented Programming', 'Databases', 'Operating Systems', 'Computer Networks'],
    placeholder: { front: 'e.g. Queue', back: 'A FIFO data structure: first in, first out.' },
    courses: [
      {
        name: 'Data Structures & Algorithms',
        emoji: '💻',
        notes: [welcome('Computer Science', 'trace tiny inputs by hand (n = 0, 1, 2) before trusting your code or your Big-O~')],
        cards: [
          { front: 'Big-O Notation', back: r`How time or space grows with input size $n$ in the worst case, e.g. $O(n \log n)$.` },
          { front: 'Stack', back: 'LIFO structure (last in, first out): push and pop at the top.' },
          { front: 'Hash Table', back: r`Maps keys to buckets with a hash function: average $O(1)$ insert and lookup.` },
          { front: 'Binary Search', back: r`Halves a sorted range each step: $O(\log n)$.` },
          { front: 'Recursion', back: 'A function calling itself on a smaller subproblem until it reaches a base case.' },
        ],
        formulas: [
          { title: 'Arithmetic Series', latex: r`\sum_{i=1}^{n} i = \frac{n(n+1)}{2}`, pinned: true, notes: 'Shows up in nested-loop counting → O(n²).' },
          { title: 'Divide & Conquer Recurrence', latex: r`T(n) = a\,T\!\left(\frac{n}{b}\right) + f(n)`, variables: 'a: number of subproblems\nb: shrink factor\nf(n): work to split/merge' },
          { title: 'Merge Sort', latex: r`T(n) = 2T\!\left(\frac{n}{2}\right) + O(n) = O(n \log n)` },
        ],
        problems: [
          {
            title: 'Counting a nested loop',
            given: 'for i = 1..n:\n    for j = 1..i:\n        work()',
            prompt: 'How many times does work() run when n = 10? What is the Big-O?',
            hint: r`$\sum_{i=1}^{n} i = \frac{n(n+1)}{2}$`,
            solution: r`The inner loop runs $i$ times, so the total is $\sum_{i=1}^{n} i = \frac{n(n+1)}{2}$
For $n = 10$: $\frac{10 \cdot 11}{2} = 55$
Growth is $\frac{n^2}{2}$, so the complexity is $O(n^2)$`,
            answer: r`55 calls, $O(n^2)$`,
          },
        ],
      },
    ],
  },
  {
    id: 'health',
    label: 'Medical / Allied Health',
    emoji: '🩺',
    blurb: 'Anatomy, physiology, nursing, med-tech',
    subjectExample: 'Pharmacology',
    classExample: 'NCM 101 Anatomy & Physiology',
    courseSuggestions: ['Anatomy & Physiology', 'Pharmacology', 'Microbiology', 'Biochemistry', 'Pathophysiology'],
    placeholder: { front: 'e.g. Bradycardia', back: 'A resting heart rate below 60 beats per minute in adults.' },
    courses: [
      {
        name: 'Anatomy & Physiology',
        emoji: '🩺',
        notes: [welcome('Medical / Allied Health', 'pair every new term with its opposite (systole/diastole, anterior/posterior)~ they stick in pairs!')],
        cards: [
          { front: 'Homeostasis', back: 'The body keeping a stable internal environment (temperature, pH, glucose).' },
          { front: 'Tachycardia', back: 'A resting heart rate above 100 beats per minute in adults.' },
          { front: 'Systole', back: 'The phase of the cardiac cycle when the ventricles contract and eject blood.' },
          { front: 'Hemoglobin', back: 'Iron-containing protein in red blood cells that carries oxygen.' },
          { front: 'Negative Feedback', back: 'A control loop that counteracts a change, bringing a variable back toward its set point.' },
        ],
        formulas: [
          { title: 'Cardiac Output', latex: r`CO = HR \times SV`, pinned: true, variables: 'HR: heart rate (beats/min)\nSV: stroke volume (mL/beat)' },
          { title: 'Mean Arterial Pressure', latex: r`MAP \approx DBP + \frac{SBP - DBP}{3}`, variables: 'SBP: systolic pressure\nDBP: diastolic pressure' },
          { title: 'Body Mass Index', latex: r`\text{BMI} = \frac{\text{mass (kg)}}{\text{height (m)}^2}` },
        ],
        problems: [
          {
            title: 'Cardiac output at rest',
            given: r`Heart rate $= 70$ beats/min
Stroke volume $= 70$ mL/beat`,
            prompt: 'Find the cardiac output in L/min.',
            hint: r`$CO = HR \times SV$`,
            solution: r`$CO = 70 \times 70 = 4900\ \text{mL/min}$
$4900\ \text{mL/min} = 4.9\ \text{L/min}$`,
            answer: r`$CO = 4.9\ \text{L/min}$`,
          },
        ],
      },
    ],
  },
  {
    id: 'general',
    label: 'General Studies',
    emoji: '📚',
    blurb: 'Gen-ed, humanities, social & natural sciences',
    subjectExample: 'Intro to Psychology',
    classExample: 'GEC 7 Global Politics',
    courseSuggestions: ['Purposive Communication', 'Mathematics in the Modern World', 'Science, Technology & Society', 'Global Politics', 'Ethics'],
    placeholder: { front: 'e.g. Opportunity cost', back: 'The value of the next-best alternative you give up when making a choice.' },
    courses: [
      {
        name: 'General Education',
        emoji: '📚',
        notes: [welcome('General Studies', 'turn each lecture heading into a question, then answer it from memory~')],
        cards: [
          { front: 'Photosynthesis', back: r`Plants turning light, $CO_2$ and water into glucose and oxygen.` },
          { front: 'Law of Demand', back: 'All else equal, as price rises, quantity demanded falls.' },
          { front: 'Primary Source', back: 'Original, first-hand evidence from the time studied: letters, data, photos.' },
          { front: 'Thesis Statement', back: 'One or two sentences stating an essay’s main, arguable claim.' },
          { front: 'Opportunity Cost', back: 'The value of the next-best alternative you give up when making a choice.' },
        ],
        formulas: [
          { title: 'Percent Change', latex: r`\%\Delta = \frac{\text{new} - \text{old}}{\text{old}} \times 100\%`, pinned: true },
          { title: 'Simple Interest', latex: r`I = Prt`, variables: 'P: principal\nr: annual rate\nt: time in years' },
        ],
        problems: [
          {
            title: 'Percent change in a score',
            given: 'Old quiz score: 80\nNew quiz score: 92',
            prompt: 'By what percent did the score increase?',
            hint: r`$\%\Delta = \frac{\text{new} - \text{old}}{\text{old}} \times 100\%$`,
            solution: r`$\frac{92 - 80}{80} \times 100\% = \frac{12}{80} \times 100\% = 15\%$`,
            answer: '15% increase',
          },
        ],
      },
    ],
  },
  {
    id: 'custom',
    label: 'Custom',
    emoji: '✨',
    blurb: 'Name your own program or track',
    subjectExample: 'Your course name',
    classExample: 'Course code and name',
    courseSuggestions: [],
    placeholder: { front: 'e.g. A key term from your course', back: 'Its definition, in your own words.' },
    courses: null,
  },
];

export const getProgram = (id) => PROGRAMS.find((p) => p.id === id) ?? null;

/** Display info for the selected program (handles the Custom label). */
export function programInfo(profile) {
  const p = getProgram(profile?.program);
  if (!p) return null;
  if (p.id === 'custom') return { ...p, label: profile.custom_program?.trim() || 'Custom' };
  return p;
}

export const countStarter = (p) =>
  (p?.courses ?? []).reduce(
    (n, c) => ({ courses: n.courses + 1, cards: n.cards + (c.cards?.length ?? 0), formulas: n.formulas + (c.formulas?.length ?? 0), problems: n.problems + (c.problems?.length ?? 0) }),
    { courses: 0, cards: 0, formulas: 0, problems: 0 },
  );
