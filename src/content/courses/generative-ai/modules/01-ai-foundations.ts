import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: AI and machine learning fundamentals                             */
/* -------------------------------------------------------------------------- */

const aiAndMachineLearning: Lesson = {
  slug: "ai-and-machine-learning",
  title: "AI and Machine Learning Fundamentals",
  level: "beginner",
  minutes: 30,
  summary: "What artificial intelligence and machine learning actually are, how a model learns from data by minimising a loss, and why we split data into train, validation and test sets.",
  objectives: [
    "Distinguish artificial intelligence, machine learning, deep learning and generative AI",
    "Explain supervised, unsupervised, self-supervised and reinforcement learning with examples",
    "Describe features, labels, parameters, loss and training in your own words",
    "Train a tiny linear model with gradient descent and evaluate it on held-out data",
    "Recognise overfitting and explain how train/validation/test splits detect it",
  ],
  keyConcepts: ["Artificial intelligence", "Machine learning", "Features and labels", "Model parameters", "Loss function", "Gradient descent", "Train/validation/test split", "Overfitting and generalisation"],

  what: `**Artificial intelligence (AI)** is the broad field of building systems that perform tasks we associate with intelligence: recognising images, understanding language, planning, playing games. Early AI was mostly **hand-written rules** ("if the email contains 'lottery', mark it as spam").

**Machine learning (ML)** is the part of AI where, instead of writing the rules, we write a *model with adjustable numbers* (its **parameters**) and let an algorithm tune those numbers from **examples**. The tuned model is then used to make predictions on data it has never seen.

**Deep learning** is ML with many-layered neural networks, and **generative AI** is deep learning used to *produce* new content (text, images, code) rather than just labels. Large language models such as the ones behind modern chat assistants sit at the end of this chain: AI ⊃ ML ⊃ deep learning ⊃ generative models ⊃ LLMs.`,

  why: `Many real problems have rules that are too numerous, fuzzy or fast-changing to write by hand: which transactions are fraudulent, which support tickets are urgent, what a user means by a sentence. ML lets you **learn those rules from data**, and update them by retraining rather than rewriting code.

As an engineer building LLM applications you rarely train models from scratch, but the vocabulary of ML is everywhere: *parameters*, *training data*, *loss*, *overfitting*, *evaluation sets*, *fine-tuning*. Understanding them explains why LLMs behave the way they do (they reproduce patterns in their training data), why they can be confidently wrong, and why you must **evaluate on data the model has not seen**.`,

  how: `Every supervised ML system follows the same loop:

1. **Collect examples.** Each example has **features** (the input, e.g. house size) and a **label** (the answer, e.g. price).
2. **Choose a model.** A function with parameters, for example \`price = w * size + b\`, where \`w\` and \`b\` start at arbitrary values.
3. **Define a loss.** A single number measuring how wrong the predictions are, e.g. **mean squared error** (the average of squared differences).
4. **Optimise.** Adjust the parameters to reduce the loss. **Gradient descent** computes how the loss changes when each parameter changes (the *gradient*) and nudges every parameter a small step in the direction that lowers the loss. Repeat thousands of times.
5. **Evaluate on held-out data.** Measure the loss or accuracy on examples that were *not* used for training. Only this tells you whether the model **generalises** or merely memorised.

Large language models use exactly this recipe at enormous scale: the "feature" is the text so far, the "label" is the next token, and the parameters number in the billions.`,

  subtopics: [
    {
      title: "Rules vs learned models",
      body: `A rule-based system encodes knowledge as explicit logic written by humans. It is transparent and predictable but brittle: every new spam trick needs a new rule. A learned model encodes knowledge as **numbers fitted to data**. It adapts to patterns nobody wrote down, but its behaviour is only as good as its data and is harder to explain.

Most production systems combine both: an LLM proposes, deterministic code validates (you will see this pattern again with structured outputs and guardrails).`,
    },
    {
      title: "Types of learning: supervised, unsupervised, self-supervised, reinforcement",
      body: `- **Supervised learning:** every example has a label. Regression predicts numbers (price), classification predicts categories (spam / not spam).
- **Unsupervised learning:** no labels; the algorithm finds structure, e.g. **clustering** customers into groups or reducing dimensions.
- **Self-supervised learning:** the labels are generated from the data itself. LLM pre-training is self-supervised: hide the next word of a sentence and predict it. This is why LLMs can learn from trillions of tokens of unlabelled web text.
- **Reinforcement learning (RL):** an agent takes actions and receives **rewards**; it learns a policy that maximises reward. RL from human feedback (RLHF) is used to make chat models helpful, covered in the Large Language Models lesson.`,
    },
    {
      title: "Features, labels, parameters and hyperparameters",
      body: `**Features** are the numeric inputs a model sees (text must be turned into numbers first; for LLMs that means tokens and embeddings). **Labels** are the targets. **Parameters** (weights and biases) are learned during training. **Hyperparameters** are choices *you* make before training: learning rate, number of epochs, model size, \`k\` in k-nearest-neighbours.

> [!TIP]
> When someone says "a 70B model", the number counts **parameters**: 70 billion learned numbers.`,
    },
    {
      title: "Loss functions and gradient descent",
      body: `A **loss function** turns "how wrong is the model?" into one number that training minimises. Regression commonly uses **mean squared error** (MSE); classification uses **cross-entropy** (covered in Training Deep Networks).

**Gradient descent** repeatedly computes the derivative of the loss with respect to each parameter and steps against it: \`w = w - learningRate * dLoss/dw\`. Too large a learning rate overshoots and diverges; too small takes forever.`,
      code: {
        language: "javascript",
        code: `// Mean squared error for predictions vs targets
const mse = (preds, ys) =>
  preds.reduce((sum, p, i) => sum + (p - ys[i]) ** 2, 0) / preds.length;

console.log(mse([2, 4], [3, 5])); // ((−1)² + (−1)²) / 2 = 1`,
      },
    },
    {
      title: "Train, validation and test sets; overfitting",
      body: `Split your data before training:

| Split | Used for | Typical share |
|---|---|---|
| Training | fitting parameters | 70–80% |
| Validation | choosing hyperparameters, early stopping | 10–15% |
| Test | one final, honest estimate | 10–15% |

**Overfitting** means the model fits noise or memorises training examples: training loss is low but validation loss is high. **Underfitting** means the model is too simple: both losses are high. The fix for overfitting is more data, a simpler model, regularisation or stopping earlier.

> [!WARNING]
> If test examples leak into training (for example, duplicated rows or benchmark questions that appear on the web), your evaluation is meaningless. This *data contamination* is a known issue for LLM benchmarks.`,
    },
  ],

  syntax: {
    body: "There is no single ML syntax, but nearly every training loop has the same shape. Here is the skeleton in plain JavaScript:",
    code: {
      language: "javascript",
      code: `// 1. data: array of [feature, label]
// 2. model: parameters + predict()
// 3. loss: how wrong predictions are
// 4. optimiser: update parameters to reduce loss
for (let epoch = 0; epoch < epochs; epoch++) {
  const grads = computeGradients(params, trainingData); // dLoss/dParam
  for (const name in params) {
    params[name] -= learningRate * grads[name];        // gradient descent step
  }
}
const testLoss = loss(params, testData);                // evaluate on unseen data`,
    },
  },

  examples: [
    {
      id: "rules-vs-learned",
      title: "A hand-written rule vs weights learned from examples",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Rule-based: a human decided which words matter.
function ruleSpam(text) {
  return /lottery|winner/i.test(text);
}

// Learned: count how often each word appears in spam vs ham examples.
const training = [
  { text: "claim your free prize now", spam: true },
  { text: "free money click now", spam: true },
  { text: "meeting moved to friday", spam: false },
  { text: "lunch on friday?", spam: false },
];
const weights = {};
for (const { text, spam } of training) {
  for (const word of text.split(" ")) {
    weights[word] = (weights[word] || 0) + (spam ? 1 : -1);
  }
}
function learnedSpam(text) {
  const score = text.split(" ").reduce((s, w) => s + (weights[w] || 0), 0);
  return score > 0;
}

const message = "free prize inside";
console.log("rule says spam:", ruleSpam(message));
console.log("learned says spam:", learnedSpam(message));
console.log("weight of 'free':", weights.free, "weight of 'friday':", weights.friday);`,
      expectedOutput: `rule says spam: false
learned says spam: true
weight of 'free': 2 weight of 'friday': -1`,
      explanation: "The rule only knows the words a human listed, so it misses a new spam message. The learned version derived word weights from four labelled examples and catches it. This is the essence of ML: behaviour comes from data, not from hand-written conditions. (Real spam filters use far more data and better models such as Naive Bayes or neural networks, but the principle is the same.)",
    },
    {
      id: "linear-regression-gd",
      title: "Training a linear model with gradient descent",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Data generated by y = 2x + 1. The model must discover w=2, b=1.
const data = [[1, 3], [2, 5], [3, 7], [4, 9]];
let w = 0;
let b = 0;
const learningRate = 0.05;

function loss() {
  return data.reduce((s, [x, y]) => s + (w * x + b - y) ** 2, 0) / data.length;
}

for (let epoch = 0; epoch <= 1000; epoch++) {
  // Gradients of mean squared error with respect to w and b
  let dw = 0;
  let db = 0;
  for (const [x, y] of data) {
    const error = w * x + b - y;
    dw += (2 / data.length) * error * x;
    db += (2 / data.length) * error;
  }
  if (epoch % 250 === 0) {
    console.log("epoch", epoch, "loss", loss().toFixed(4), "w", w.toFixed(3), "b", b.toFixed(3));
  }
  w -= learningRate * dw;
  b -= learningRate * db;
}
console.log("prediction for x=10:", (w * 10 + b).toFixed(2));`,
      expectedOutput: `epoch 0 loss 41.0000 w 0.000 b 0.000
epoch 250 loss 0.0000 w 2.002 b 0.993
epoch 500 loss 0.0000 w 2.000 b 1.000
epoch 750 loss 0.0000 w 2.000 b 1.000
epoch 1000 loss 0.0000 w 2.000 b 1.000
prediction for x=10: 21.00`,
      explanation: "Each epoch computes how the loss would change if `w` or `b` moved slightly (the gradient) and steps the opposite way. Loss falls quickly at first, then slowly as the parameters approach `w=2, b=1`. The model then predicts unseen inputs such as `x=10`. Neural networks, including LLMs, are trained with the same idea, just with billions of parameters and gradients computed by backpropagation.",
    },
    {
      id: "knn-classifier",
      title: "k-nearest neighbours: a model that learns by remembering",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Features: [weight in kg, ear length in cm]
const train = [
  { x: [4, 7], label: "cat" }, { x: [5, 6], label: "cat" }, { x: [3, 8], label: "cat" },
  { x: [25, 12], label: "dog" }, { x: [30, 10], label: "dog" }, { x: [20, 11], label: "dog" },
];

function distance(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

function predict(point, k) {
  const nearest = [...train]
    .sort((p, q) => distance(p.x, point) - distance(q.x, point))
    .slice(0, k);
  const votes = {};
  for (const n of nearest) votes[n.label] = (votes[n.label] || 0) + 1;
  return Object.entries(votes).sort((a, b) => b[1] - a[1])[0][0];
}

const test = [
  { x: [6, 7], label: "cat" },
  { x: [22, 13], label: "dog" },
  { x: [12, 9], label: "cat" },
];
let correct = 0;
for (const t of test) {
  const guess = predict(t.x, 3);
  console.log(t.x, "->", guess);
  if (guess === t.label) correct++;
}
console.log("test accuracy:", correct + "/" + test.length);`,
      expectedOutput: `[ 6, 7 ] -> cat
[ 22, 13 ] -> dog
[ 12, 9 ] -> cat
test accuracy: 3/3`,
      explanation: "k-NN has no trained parameters: it stores the training set and labels a new point by majority vote of its `k` closest examples. `k` is a **hyperparameter**. The same *nearest neighbour in a vector space* idea powers semantic search over embeddings, which you will meet in the RAG module. Note that features on different scales (kg vs cm) distort distances; real pipelines normalise features first.",
    },
    {
      id: "overfitting-memoriser",
      title: "Real-world: detecting overfitting with a held-out test set",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Noisy measurements of roughly y = 3x
const trainSet = [[1, 3.2], [2, 5.8], [3, 9.1], [4, 12.3], [5, 14.6]];
const testSet = [[6, 18.2], [7, 20.7], [2.5, 7.4]];

// Model A: memorise every training pair (a lookup table)
const table = new Map(trainSet);
const memoriser = (x) => (table.has(x) ? table.get(x) : 0);

// Model B: a straight line through the origin, slope fitted by least squares
const slope =
  trainSet.reduce((s, [x, y]) => s + x * y, 0) /
  trainSet.reduce((s, [x]) => s + x * x, 0);
const line = (x) => slope * x;

const mse = (model, set) =>
  set.reduce((s, [x, y]) => s + (model(x) - y) ** 2, 0) / set.length;

console.log("slope:", slope.toFixed(3));
console.log("memoriser train MSE:", mse(memoriser, trainSet).toFixed(2), "test MSE:", mse(memoriser, testSet).toFixed(2));
console.log("line      train MSE:", mse(line, trainSet).toFixed(2), "test MSE:", mse(line, testSet).toFixed(2));`,
      expectedOutput: `slope: 2.987
memoriser train MSE: 0.00 test MSE: 271.50
line      train MSE: 0.07 test MSE: 0.04`,
      explanation: "The memoriser achieves a perfect training score and is useless on new inputs: textbook **overfitting**. The simple line has a slightly worse training score but generalises. Only the held-out test set reveals the difference, which is why every evaluation you build for an LLM application (Evaluation lesson) must use examples the system was not tuned on.",
    },
  ],

  internals: `### What "learning" means numerically

A model is a function \`f(x; θ)\` where \`θ\` (theta) is the vector of parameters. Training solves an **optimisation problem**: find \`θ\` that minimises the average loss over the training set. For a linear model with MSE this has a closed-form solution, but neural networks do not, so we use iterative **gradient descent**.

### Why gradients point the right way

The gradient \`∇L(θ)\` is the direction in which the loss increases fastest. Moving a small step in \`-∇L\` decreases the loss (to first order). With a well-chosen learning rate, repeating this converges to a minimum. For neural networks the loss surface is non-convex, so we find a *good* minimum rather than the global one; in practice that works remarkably well.

### Generalisation

What we actually want is low loss on the **true distribution** of future inputs, which we cannot measure directly. The held-out test loss is our estimate. The gap between training and test loss is the **generalisation gap**. Bigger models can memorise more, yet very large models trained on very large datasets still generalise, a phenomenon studied under the name *scaling laws*.

> [!NOTE]
> Modern LLMs are trained for roughly one pass (or a few) over most of their data, which limits memorisation, but they still reproduce rare training text verbatim sometimes. That is overfitting in a different guise.`,

  mistakes: [
    {
      title: "Evaluating on the training data",
      explanation: "A model scored on the same examples it learned from looks far better than it is. Always hold out a test set, and never tune prompts, hyperparameters or thresholds against it.",
      wrong: { language: "javascript", code: `model.fit(allExamples);\nconsole.log("accuracy", model.score(allExamples)); // optimistic, often near 100%` },
      right: { language: "javascript", code: `const [trainSet, testSet] = split(shuffle(allExamples), 0.8);\nmodel.fit(trainSet);\nconsole.log("accuracy", model.score(testSet)); // honest estimate` },
    },
    {
      title: "Using a learning rate that is too large",
      explanation: "If each step overshoots the minimum, the loss grows instead of shrinking, eventually becoming `Infinity` or `NaN`. Lower the learning rate (try dividing by 10) or normalise your features.",
      wrong: { language: "javascript", code: `const learningRate = 1.0; // loss: 41 → 290 → 2000 → ... NaN` },
      right: { language: "javascript", code: `const learningRate = 0.05; // loss decreases smoothly` },
    },
    {
      title: "Splitting without shuffling (or shuffling time series)",
      explanation: "If data is sorted (by date, by class), taking the last 20% as the test set gives a biased split. Shuffle first for independent examples. For time series, do the opposite: train on the past, test on the future, never shuffle across time.",
    },
    {
      title: "Thinking 'AI' means one technology",
      explanation: "Rules engines, classic ML (trees, regression), deep learning and LLMs have very different costs and failure modes. A gradient-boosted tree on tabular data is often cheaper and more accurate than an LLM for structured prediction. Pick the simplest tool that meets the requirement.",
    },
  ],

  bestPractices: [
    "Start with a baseline (a rule, a majority-class guess, a linear model) so you know whether a complex model is actually better.",
    "Split data into train/validation/test **before** looking closely at it, and keep the test set untouched until the end.",
    "Track both training and validation metrics: diverging curves signal overfitting.",
    "Normalise numeric features to similar scales before distance-based or gradient-based learning.",
    "Document where your training data came from; data quality and provenance matter more than model choice.",
  ],

  interview: [
    {
      question: "What is the difference between AI, machine learning and deep learning?",
      answer: "AI is the broad goal of making machines perform intelligent tasks, including rule-based systems. Machine learning is the subset where behaviour is learned from data by fitting model parameters. Deep learning is ML using multi-layer neural networks, which learn their own feature representations. LLMs are deep learning models trained to predict text.",
      level: "beginner",
    },
    {
      question: "What is overfitting and how do you detect it?",
      answer: "Overfitting is when a model fits the training data (including its noise) so closely that it performs poorly on new data. You detect it by comparing training and validation/test metrics: low training loss with much higher validation loss is the signature. Remedies include more data, regularisation, smaller models, data augmentation and early stopping.",
      level: "beginner",
    },
    {
      question: "Why do we need a validation set in addition to a test set?",
      answer: "Every decision tuned against a dataset (learning rate, model size, prompt wording, decision threshold) leaks information about that set into the model. The validation set absorbs that tuning; the test set is used once at the end for an unbiased estimate. If you tune on the test set it becomes a second validation set and your reported numbers are optimistic.",
      level: "intermediate",
    },
    {
      question: "Is LLM pre-training supervised or unsupervised?",
      answer: "It is usually called **self-supervised**: there are no human labels, but the training objective is a supervised one (predict the next token), with labels derived automatically from the text itself. Later stages such as instruction tuning are supervised with human-written examples, and preference tuning uses reinforcement learning or related methods.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "aif-mse",
      title: "Implement mean squared error",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `mse(predictions, targets)` that returns the mean of the squared differences between the two arrays. Return `0` for empty arrays.",
      requirements: ["Square each difference", "Divide by the number of items", "Handle empty input without returning NaN"],
      input: "mse([2, 4], [3, 5])",
      expectedOutput: "1",
      starter: `function mse(predictions, targets) {
  // Return the average of (prediction - target)^2
  return NaN;
}
`,
      hints: [
        "Loop over the indices and accumulate `(predictions[i] - targets[i]) ** 2`.",
        "Divide the sum by `predictions.length`, but check for length 0 first.",
      ],
      tests: [
        { description: "mse([2, 4], [3, 5]) is 1", call: "mse([2, 4], [3, 5])", expected: 1 },
        { description: "perfect predictions give 0", call: "mse([1, 2, 3], [1, 2, 3])", expected: 0 },
        { description: "mse([0, 0], [3, 4]) is 12.5", call: "mse([0, 0], [3, 4])", expected: 12.5 },
        { description: "empty arrays give 0", call: "mse([], [])", expected: 0, hidden: true },
      ],
      solution: `function mse(predictions, targets) {
  if (predictions.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < predictions.length; i++) {
    sum += (predictions[i] - targets[i]) ** 2;
  }
  return sum / predictions.length;
}`,
      explanation: "Squaring makes every error positive and punishes large errors more than small ones, which is why MSE is sensitive to outliers. Averaging makes the value independent of dataset size so losses from different batches can be compared.",
    },
    {
      kind: "code",
      id: "aif-knn",
      title: "k-nearest-neighbour prediction",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `knnPredict(train, point, k)`. `train` is an array of `{ x: number[], label: string }`, `point` is a `number[]`. Return the most common label among the `k` training examples with the smallest Euclidean distance to `point`. If two labels tie on votes, return the label of the closest neighbour among the tied labels.",
      requirements: ["Use Euclidean distance over all dimensions", "Take exactly the k nearest examples", "Break vote ties using the nearest neighbour"],
      input: "knnPredict([{x:[0,0],label:'a'},{x:[5,5],label:'b'}], [1,1], 1)",
      expectedOutput: "'a'",
      starter: `function knnPredict(train, point, k) {
  // 1. compute distances  2. sort  3. take k  4. vote
  return train[0].label;
}
`,
      hints: [
        "Map each example to `{ label, d }` where `d = Math.sqrt(sum of squared differences)`.",
        "Sort by `d` ascending and slice the first `k`.",
        "Count votes in an object. Iterate the k nearest in order and keep the first label whose count equals the maximum: that handles ties.",
      ],
      tests: [
        { description: "1-NN picks the closest label", call: "knnPredict([{x:[0,0],label:'a'},{x:[5,5],label:'b'}], [1,1], 1)", expected: "a" },
        { description: "majority vote with k=3", call: "knnPredict([{x:[0],label:'a'},{x:[1],label:'b'},{x:[2],label:'b'},{x:[10],label:'a'}], [1.2], 3)", expected: "b" },
        { description: "works in 3 dimensions", call: "knnPredict([{x:[0,0,0],label:'low'},{x:[9,9,9],label:'high'},{x:[8,9,9],label:'high'}], [7,7,7], 3)", expected: "high" },
        { description: "tie broken by nearest", call: "knnPredict([{x:[0],label:'a'},{x:[3],label:'b'}], [1], 2)", expected: "a", hidden: true },
      ],
      solution: `function knnPredict(train, point, k) {
  const scored = train.map((ex) => ({
    label: ex.label,
    d: Math.sqrt(ex.x.reduce((s, v, i) => s + (v - point[i]) ** 2, 0)),
  }));
  scored.sort((a, b) => a.d - b.d);
  const nearest = scored.slice(0, k);
  const votes = {};
  for (const n of nearest) votes[n.label] = (votes[n.label] || 0) + 1;
  const best = Math.max(...Object.values(votes));
  // nearest is sorted by distance, so the first label with max votes wins ties
  return nearest.find((n) => votes[n.label] === best).label;
}`,
      explanation: "k-NN is the simplest model that generalises: it assumes similar inputs have similar labels. Sorting is O(n log n) per query, fine for tiny data; vector databases use approximate indexes to do the same search over millions of vectors (see the Semantic Search lesson).",
    },
    {
      kind: "self-check",
      id: "aif-pick-approach",
      title: "Choose the learning approach",
      difficulty: "easy",
      language: "text",
      prompt: `For each scenario, name the most fitting approach (rule-based, supervised, unsupervised, self-supervised, reinforcement learning) and justify it in one sentence:

1. Reject passwords shorter than 12 characters.
2. Predict whether a loan will default, given 50,000 historic loans with outcomes.
3. Group 1 million support tickets into themes nobody has defined yet.
4. Pre-train a model on 10 TB of unlabelled text.
5. Teach a robot arm to stack blocks by trial and error with a success signal.`,
      requirements: ["One approach per scenario", "A one-sentence justification each"],
      hints: ["Ask: are there labels? Who creates them?", "If the rule is precise and stable, ML adds cost without benefit."],
      checklist: [
        "1 → rule-based: the requirement is exact and fully known",
        "2 → supervised (classification): labelled outcomes exist",
        "3 → unsupervised (clustering): no labels, discover structure",
        "4 → self-supervised: labels (next tokens) come from the text itself",
        "5 → reinforcement learning: actions, environment, reward signal",
      ],
      solution: "1 rule-based; 2 supervised classification; 3 unsupervised clustering (often over text embeddings); 4 self-supervised next-token prediction; 5 reinforcement learning.",
      explanation: "The deciding questions are whether labels exist, where they come from, and whether the rule is simple enough to write down. Choosing ML where a rule suffices adds cost and unpredictability.",
    },
  ],

  quiz: [
    {
      id: "aif-q-hierarchy",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which statement correctly orders these fields from broadest to narrowest?",
      options: ["ML ⊃ AI ⊃ deep learning ⊃ LLMs", "AI ⊃ ML ⊃ deep learning ⊃ LLMs", "Deep learning ⊃ AI ⊃ ML ⊃ LLMs", "LLMs ⊃ deep learning ⊃ ML ⊃ AI"],
      answer: 1,
      optionNotes: ["AI is broader than ML: rule-based systems are AI but not ML.", null, "Deep learning is a subset of ML.", "This is reversed."],
      explanation: "AI includes all approaches; ML is the data-driven subset; deep learning is ML with deep neural networks; LLMs are one family of deep learning models.",
    },
    {
      id: "aif-q-overfit",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Training loss keeps falling, but validation loss started rising after epoch 20. What is happening and what should you do?",
      options: [
        "Underfitting: train longer",
        "Overfitting: stop around epoch 20 or regularise",
        "The learning rate is too small: increase it",
        "The test set is too large: shrink it",
      ],
      answer: 1,
      optionNotes: ["Underfitting shows high training loss too.", null, "A small learning rate slows training loss, it does not make validation loss rise.", "Set size does not cause this pattern."],
      explanation: "Diverging curves mean the model is learning training-specific noise. Early stopping (keep the epoch-20 checkpoint), regularisation or more data address it.",
    },
    {
      id: "aif-q-selfsup",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "LLM pre-training requires humans to label which word comes next in each training sentence.",
      answer: false,
      explanation: "The next word is already in the text, so labels are free. That is what makes training on trillions of tokens feasible.",
    },
    {
      id: "aif-q-gd-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "One gradient-descent step on `loss(w) = (w - 3)²` starting at `w = 1` with learning rate `0.25`. What is the new `w`? (Gradient is `2(w - 3)`.)",
      code: { language: "javascript", code: `let w = 1;\nconst grad = 2 * (w - 3);\nw = w - 0.25 * grad;\nconsole.log(w);` },
      options: ["1", "2", "3", "0"],
      answer: 1,
      explanation: "The gradient is `2 × (1 − 3) = −4`. `w = 1 − 0.25 × (−4) = 2`. The step moves `w` toward the minimum at 3.",
    },
    {
      id: "aif-q-hyper",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which of these are **hyperparameters** rather than learned parameters? (Select all that apply)",
      options: ["Learning rate", "The weight `w` of a linear model", "Number of training epochs", "`k` in k-nearest neighbours", "A neuron's bias"],
      answers: [0, 2, 3],
      optionNotes: [null, "Weights are learned by training.", null, null, "Biases are learned like weights."],
      explanation: "Hyperparameters are chosen by the engineer (and tuned on the validation set). Weights and biases are what training adjusts.",
    },
    {
      id: "aif-q-split",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "The dataset split used exactly once, at the very end, for an unbiased performance estimate is called the ____ set.",
      accepted: ["test", "test set", "held-out test", "holdout"],
      explanation: "The test set must not influence any decision, otherwise it no longer gives an unbiased estimate.",
    },
  ],

  recap: [
    "AI ⊃ ML ⊃ deep learning ⊃ generative models ⊃ LLMs.",
    "ML fits parameters to examples by minimising a loss; gradient descent steps against the gradient.",
    "Supervised uses labels, unsupervised finds structure, self-supervised makes labels from data (LLM pre-training), RL learns from rewards.",
    "Hyperparameters (learning rate, epochs, k) are chosen by you; parameters are learned.",
    "Evaluate on held-out data: low training loss with high validation loss means overfitting.",
  ],

  flashcards: [
    { id: "aif-fc-ml", kind: "definition", front: "What is machine learning?", back: "Building models whose behaviour comes from **parameters fitted to data** rather than from hand-written rules." },
    { id: "aif-fc-loss", kind: "concept", front: "What is a loss function?", back: "A function that turns prediction errors into one number that training minimises (e.g. MSE, cross-entropy)." },
    { id: "aif-fc-gd", kind: "syntax", front: "Gradient descent update rule", back: "`param = param - learningRate * dLoss/dParam`" },
    { id: "aif-fc-overfit", kind: "mistake", front: "Signature of overfitting?", back: "Training loss low and falling; validation loss high or rising." },
    { id: "aif-fc-selfsup", kind: "interview", front: "Why is LLM pre-training called self-supervised?", back: "Labels (the next token) are taken from the text itself, so no human labelling is needed." },
  ],

  references: [
    { label: "Google Machine Learning Crash Course", url: "https://developers.google.com/machine-learning/crash-course" },
    { label: "Google ML Glossary", url: "https://developers.google.com/machine-learning/glossary" },
    { label: "Goodfellow, Bengio, Courville: Deep Learning (Ch. 5, ML basics)", url: "https://www.deeplearningbook.org/" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: Neural networks                                                  */
/* -------------------------------------------------------------------------- */

const neuralNetworks: Lesson = {
  slug: "neural-networks",
  title: "Neural Networks: Neurons, Layers and the Forward Pass",
  level: "beginner",
  minutes: 30,
  summary: "Build artificial neurons from weights, biases and activation functions, stack them into layers, and run a forward pass that solves XOR.",
  objectives: [
    "Compute the output of a single artificial neuron by hand",
    "Explain why non-linear activation functions are essential",
    "Run a forward pass through a multi-layer network using matrix-vector products",
    "Explain why a single perceptron cannot learn XOR but a two-layer network can",
  ],
  keyConcepts: ["Artificial neuron", "Weights and bias", "Activation function (ReLU, sigmoid, tanh)", "Perceptron", "Dense layer", "Multi-layer perceptron", "Forward pass", "Linear separability"],

  what: `An **artificial neural network** is a function built from many simple units called **neurons**. Each neuron takes several numbers as input, multiplies each by a **weight**, adds them up together with a **bias**, and passes the sum through an **activation function**:

\`output = activation(w1·x1 + w2·x2 + … + wn·xn + b)\`

Neurons are arranged in **layers**. The outputs of one layer are the inputs of the next. Running an input through all layers to get a prediction is the **forward pass**. A network with an input layer, one or more **hidden layers** and an output layer is called a **multi-layer perceptron (MLP)** or feed-forward network.

Every large language model is, at its core, a very large neural network: the feed-forward blocks inside a transformer are exactly the MLPs you build in this lesson.`,

  why: `Linear models (one weighted sum) can only draw straight-line boundaries. Real data (images, speech, language) has curved, tangled structure. Stacking neurons with non-linear activations lets a network represent **almost any function** given enough units (the *universal approximation theorem*), and, crucially, it can **learn its own features** instead of relying on hand-engineered ones.

You will not hand-code networks in production (frameworks such as PyTorch and JAX do it), but knowing what a forward pass computes demystifies terms you will see constantly with LLMs: *parameters*, *hidden size*, *layers*, *activations*, *FLOPs*, and why inference cost grows with model size.`,

  how: `A dense (fully connected) layer with \`n\` inputs and \`m\` neurons stores an \`m × n\` **weight matrix** \`W\` and a bias vector \`b\` of length \`m\`. For an input vector \`x\`:

1. Compute \`z = W·x + b\`: each row of \`W\` dotted with \`x\`, plus that neuron's bias. \`z\` is the **pre-activation**.
2. Apply the activation element-wise: \`a = f(z)\`. Common choices: **ReLU** \`max(0, z)\`, **sigmoid** \`1 / (1 + e^-z)\` (squashes to 0..1), **tanh** (−1..1). Transformers typically use smooth ReLU variants such as **GELU** or **SwiGLU**.
3. Feed \`a\` into the next layer. The last layer often has no activation (regression) or a **softmax** (probabilities over classes or, in an LLM, over the vocabulary).

The parameter count of a layer is \`m·n + m\`. Summing over layers gives the model's size. The forward pass is dominated by matrix multiplications, which is why GPUs (built for parallel multiply-adds) are the hardware of deep learning.`,

  subtopics: [
    {
      title: "The perceptron",
      body: `The **perceptron** (Rosenblatt, 1958) is a single neuron with a step activation: output 1 if \`w·x + b > 0\`, else 0. Geometrically, \`w·x + b = 0\` is a line (a hyperplane in more dimensions); the perceptron says which side a point is on.

It learns with a simple rule: for each misclassified example, \`w += lr * (target - output) * x\` and \`b += lr * (target - output)\`. It provably converges if the classes are **linearly separable** (AND, OR), and never converges for XOR, which no single line can separate. This limitation (highlighted by Minsky and Papert in 1969) contributed to the first "AI winter".`,
    },
    {
      title: "Activation functions and why non-linearity matters",
      body: `Without an activation, stacking layers is pointless: \`W2·(W1·x)\` equals \`(W2·W1)·x\`, a single linear layer. Non-linear activations break this collapse and let depth add expressive power.

| Activation | Formula | Range | Notes |
|---|---|---|---|
| ReLU | \`max(0, z)\` | [0, ∞) | cheap, default for hidden layers |
| Sigmoid | \`1/(1+e^-z)\` | (0, 1) | probabilities; saturates, small gradients |
| Tanh | \`(e^z - e^-z)/(e^z + e^-z)\` | (−1, 1) | zero-centred sigmoid |
| GELU / SwiGLU | smooth ReLU-like | ≈ [−0.17, ∞) / ℝ | used in transformer feed-forward blocks |`,
      code: {
        language: "javascript",
        code: `const relu = (z) => Math.max(0, z);
const sigmoid = (z) => 1 / (1 + Math.exp(-z));
console.log(relu(-2), relu(3), sigmoid(0)); // 0 3 0.5`,
      },
    },
    {
      title: "Layers as matrix multiplication",
      body: `Computing every neuron in a layer one by one is the same as one **matrix-vector product**. Processing a *batch* of inputs at once turns it into a **matrix-matrix product**, which hardware executes extremely efficiently. Frameworks describe shapes like \`[batch, features]\`; an LLM's hidden states have shape \`[batch, sequence_length, hidden_size]\`.`,
    },
    {
      title: "Depth, width and learned features",
      body: `**Width** is the number of neurons per layer; **depth** is the number of layers. Early layers learn simple features (edges in images, character patterns in text); deeper layers combine them into more abstract ones (faces, syntax, topics). This *representation learning* is what distinguishes deep learning from classic ML, where features were hand-crafted. In transformers, the residual stream carries these representations from layer to layer (see the Transformer Architecture lesson).`,
    },
  ],

  syntax: {
    body: "A dense layer in plain JavaScript, written the way frameworks conceptually compute it (`y = f(Wx + b)`):",
    code: {
      language: "javascript",
      code: `function dense(x, W, b, activation = (z) => z) {
  // W has one row per neuron; each row has one weight per input
  return W.map((row, i) =>
    activation(row.reduce((sum, w, j) => sum + w * x[j], 0) + b[i])
  );
}

// PyTorch equivalent (not runnable here):
// layer = torch.nn.Linear(in_features=2, out_features=3)
// y = torch.relu(layer(x))`,
    },
  },

  examples: [
    {
      id: "single-neuron",
      title: "A single neuron by hand",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Should I bring an umbrella? inputs: [cloudiness 0..1, rain forecast 0..1]
const weights = [1.5, 3.0];
const bias = -2.0;
const sigmoid = (z) => 1 / (1 + Math.exp(-z));

function neuron(x) {
  const z = weights[0] * x[0] + weights[1] * x[1] + bias; // weighted sum
  return sigmoid(z);                                      // activation
}

for (const day of [[0.1, 0.0], [0.9, 0.2], [0.8, 0.9]]) {
  console.log(day, "->", neuron(day).toFixed(3));
}`,
      expectedOutput: `[ 0.1, 0 ] -> 0.136
[ 0.9, 0.2 ] -> 0.488
[ 0.8, 0.9 ] -> 0.870`,
      explanation: "The weights say the rain forecast matters twice as much as cloudiness; the negative bias means the neuron leans towards 'no' unless the evidence is strong. Sigmoid turns the weighted sum into a value between 0 and 1 that can be read as a probability. A network is millions of these, with weights learned rather than chosen.",
    },
    {
      id: "perceptron-and-or",
      title: "Training a perceptron on AND, and failing on XOR",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function trainPerceptron(samples, epochs, lr) {
  let w = [0, 0];
  let b = 0;
  const predict = (x) => (w[0] * x[0] + w[1] * x[1] + b > 0 ? 1 : 0);
  for (let e = 0; e < epochs; e++) {
    for (const [x, target] of samples) {
      const error = target - predict(x);
      w = [w[0] + lr * error * x[0], w[1] + lr * error * x[1]];
      b += lr * error;
    }
  }
  return samples.map(([x]) => predict(x));
}

const inputs = [[0, 0], [0, 1], [1, 0], [1, 1]];
const AND = inputs.map((x) => [x, x[0] & x[1]]);
const XOR = inputs.map((x) => [x, x[0] ^ x[1]]);

console.log("AND targets ", AND.map((s) => s[1]), "learned", trainPerceptron(AND, 20, 1));
console.log("XOR targets ", XOR.map((s) => s[1]), "learned", trainPerceptron(XOR, 20, 1));`,
      expectedOutput: `AND targets  [ 0, 0, 0, 1 ] learned [ 0, 0, 0, 1 ]
XOR targets  [ 0, 1, 1, 0 ] learned [ 1, 1, 0, 0 ]`,
      explanation: "AND is linearly separable: one line splits `(1,1)` from the rest, and the perceptron rule finds it. XOR needs the points `(0,1)` and `(1,0)` on one side and `(0,0)`, `(1,1)` on the other, which no single line achieves, so the weights keep oscillating and at least one prediction stays wrong no matter how many epochs you run.",
    },
    {
      id: "mlp-xor",
      title: "A two-layer network that solves XOR",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const step = (z) => (z > 0 ? 1 : 0);

function dense(x, W, b, f) {
  return W.map((row, i) => f(row.reduce((s, w, j) => s + w * x[j], 0) + b[i]));
}

// Hidden layer: neuron 1 computes OR, neuron 2 computes AND
const W1 = [[1, 1], [1, 1]];
const b1 = [-0.5, -1.5];
// Output: OR AND NOT(AND)  => XOR
const W2 = [[1, -2]];
const b2 = [-0.5];

for (const x of [[0, 0], [0, 1], [1, 0], [1, 1]]) {
  const hidden = dense(x, W1, b1, step);
  const out = dense(hidden, W2, b2, step);
  console.log(x, "hidden", hidden, "-> xor", out[0]);
}`,
      expectedOutput: `[ 0, 0 ] hidden [ 0, 0 ] -> xor 0
[ 0, 1 ] hidden [ 1, 0 ] -> xor 1
[ 1, 0 ] hidden [ 1, 0 ] -> xor 1
[ 1, 1 ] hidden [ 1, 1 ] -> xor 0`,
      explanation: "The hidden layer **re-represents** the input: in the space of (OR, AND) the four points become linearly separable, so a single output neuron can finish the job. This is the key idea of deep learning: hidden layers learn new features that make the final decision easy. Here the weights were chosen by hand; the next lesson shows how training finds them automatically.",
    },
    {
      id: "count-parameters",
      title: "Real-world: counting parameters and multiply-adds",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Layer sizes of an MLP: input 784 (28x28 image) -> 256 -> 128 -> 10 classes
const sizes = [784, 256, 128, 10];

let params = 0;
let multiplyAdds = 0;
for (let i = 1; i < sizes.length; i++) {
  const n = sizes[i - 1];
  const m = sizes[i];
  params += m * n + m;   // weights + biases
  multiplyAdds += m * n; // one multiply-add per weight per input
  console.log("layer " + i + ": " + n + " -> " + m + ", params " + (m * n + m));
}
console.log("total parameters:", params);
console.log("multiply-adds per example:", multiplyAdds);
// A transformer feed-forward block with hidden size 4096 expanding to 4x:
const d = 4096;
console.log("one FFN block params (millions):", ((2 * d * 4 * d) / 1e6).toFixed(1));`,
      expectedOutput: `layer 1: 784 -> 256, params 200960
layer 2: 256 -> 128, params 32896
layer 3: 128 -> 10, params 1290
total parameters: 235146
multiply-adds per example: 234752
one FFN block params (millions): 134.2`,
      explanation: "Parameter count drives memory (each parameter takes 2 bytes in 16-bit precision) and compute (roughly two FLOPs per parameter per token for a forward pass). A single feed-forward block of a mid-sized LLM already holds over 100 million weights, and models stack dozens of such blocks, which is how totals reach billions.",
    },
  ],

  internals: `### From neurons to tensors

Frameworks never loop over neurons. They store weights as **tensors** (multi-dimensional arrays) and call highly optimised matrix-multiplication kernels (cuBLAS on NVIDIA GPUs). A batch of 32 inputs through a 784→256 layer is a single \`[32×784] · [784×256]\` multiplication.

### Numeric precision

Training traditionally used 32-bit floats. Modern LLMs train in **bfloat16** or mixed precision and are often served **quantised** to 8 or 4 bits per weight, trading a little accuracy for much lower memory and faster inference. That is why the same model can run on a laptop in quantised form.

### Initialisation

Weights start as small random numbers, not zeros. If all weights in a layer were equal, every neuron would compute the same thing and receive the same gradient forever (the *symmetry* problem). Schemes like Xavier/Glorot and He initialisation scale the random values by layer size so activations neither vanish nor explode as they pass through many layers.

> [!NOTE]
> The biological analogy is loose. Artificial neurons are differentiable arithmetic, not models of real neurons.`,

  mistakes: [
    {
      title: "Stacking layers without non-linear activations",
      explanation: "Two linear layers compose into one linear layer, so the network can still only draw straight boundaries. Put a non-linearity (ReLU, GELU) between hidden layers.",
      wrong: { language: "javascript", code: `const h = dense(x, W1, b1);      // identity activation\nconst y = dense(h, W2, b2);      // still just a linear model` },
      right: { language: "javascript", code: `const h = dense(x, W1, b1, relu); // non-linear hidden layer\nconst y = dense(h, W2, b2);` },
    },
    {
      title: "Mixing up weight-matrix orientation",
      explanation: "Some code stores `W` as `[out, in]` (one row per neuron, as PyTorch's `nn.Linear` does) and computes `W·x`; other code stores `[in, out]` and computes `x·W`. Mixing conventions silently produces wrong results or shape errors. Decide one convention and check shapes.",
    },
    {
      title: "Initialising all weights to zero",
      explanation: "With identical weights, all neurons in a layer stay identical during training and the layer behaves like a single neuron. Use small random initial values with a seeded generator for reproducibility.",
      wrong: { language: "javascript", code: `const W = Array.from({ length: 4 }, () => [0, 0]);` },
      right: { language: "javascript", code: `const W = Array.from({ length: 4 }, () => [rand() - 0.5, rand() - 0.5]); // seeded rand` },
    },
  ],

  bestPractices: [
    "Write down tensor shapes for every layer before coding; most neural-network bugs are shape bugs.",
    "Use ReLU-family activations for hidden layers by default; reserve sigmoid/softmax for outputs that represent probabilities.",
    "Seed random number generators so experiments are reproducible.",
    "Estimate parameter count and memory (`params × bytes per param`) before choosing or deploying a model.",
  ],

  interview: [
    {
      question: "Why do neural networks need non-linear activation functions?",
      answer: "A composition of linear functions is linear, so without non-linearities any number of layers collapses into a single linear layer that can only separate data with a hyperplane. Non-linear activations let deeper networks represent curved decision boundaries and, in the limit, approximate any continuous function.",
      level: "beginner",
    },
    {
      question: "Why can't a single perceptron learn XOR?",
      answer: "A perceptron's decision boundary is a single line (hyperplane). XOR's positive points (0,1) and (1,0) and negative points (0,0) and (1,1) are not linearly separable. A hidden layer can map the inputs into a new space (for example OR and AND features) where they become separable.",
      level: "beginner",
    },
    {
      question: "How many parameters does a dense layer from 512 inputs to 1024 outputs have?",
      answer: "`512 × 1024` weights plus `1024` biases = 525,312 parameters. In general `in × out + out`.",
      level: "intermediate",
    },
    {
      question: "Where do MLPs appear inside a transformer-based LLM?",
      answer: "Every transformer block contains a position-wise feed-forward network: typically a linear expansion to about 4× the hidden size, a non-linearity such as GELU or SwiGLU, and a projection back. These feed-forward layers hold most of the model's parameters and are thought to store much of its factual associations, while attention moves information between token positions.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "aif-dense-relu",
      title: "Implement a dense ReLU layer",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `denseRelu(x, W, b)` returning `relu(W·x + b)`. `W` is an array of rows (one row per output neuron, one weight per input), `b` has one bias per neuron.",
      requirements: ["Output length equals the number of rows in W", "Apply ReLU (`max(0, z)`) to each neuron", "Do not mutate the inputs"],
      input: "denseRelu([1, 2], [[1, 1], [-1, 0]], [0, 0])",
      expectedOutput: "[3, 0]",
      starter: `function denseRelu(x, W, b) {
  // For each row of W: dot product with x, add bias, apply ReLU
  return [];
}
`,
      hints: [
        "Use `W.map((row, i) => ...)` so you get one output per neuron.",
        "Inside, `row.reduce((s, w, j) => s + w * x[j], 0) + b[i]`, then `Math.max(0, z)`.",
      ],
      tests: [
        { description: "basic layer", call: "denseRelu([1, 2], [[1, 1], [-1, 0]], [0, 0])", expected: [3, 0] },
        { description: "bias is added", call: "denseRelu([0, 0], [[1, 1], [1, 1]], [2, -2])", expected: [2, 0] },
        { description: "three inputs, one neuron", call: "denseRelu([1, 2, 3], [[1, 0, -1]], [5])", expected: [3] },
        { description: "three neurons", call: "denseRelu([2], [[1], [-1], [0.5]], [0, 0, 0])", expected: [2, 0, 1], hidden: true },
      ],
      solution: `function denseRelu(x, W, b) {
  return W.map((row, i) => {
    const z = row.reduce((sum, w, j) => sum + w * x[j], 0) + b[i];
    return Math.max(0, z);
  });
}`,
      explanation: "Each output neuron is a dot product of its weight row with the input, plus its bias, clipped at zero by ReLU. This is exactly one `nn.Linear` followed by `relu` in a framework.",
    },
    {
      kind: "code",
      id: "aif-mlp-forward",
      title: "Forward pass through a whole network",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `forward(x, layers)`. `layers` is an array of `{ W, b, activation }` where `activation` is `'relu'`, `'sigmoid'` or `'none'`. Pass `x` through each layer in order and return the final output array. Round each final value to 4 decimal places with `Math.round(v * 1e4) / 1e4`.",
      requirements: ["Support relu, sigmoid and none activations", "Feed each layer's output into the next", "Round only the final output"],
      input: "forward([1, 1], [{ W: [[1, 1]], b: [0], activation: 'none' }])",
      expectedOutput: "[2]",
      starter: `function forward(x, layers) {
  let a = x;
  // loop over layers, apply W·a + b and the activation
  return a;
}
`,
      hints: [
        "Define an object of activation functions: `{ relu: z => Math.max(0, z), sigmoid: z => 1 / (1 + Math.exp(-z)), none: z => z }`.",
        "For each layer: `a = layer.W.map((row, i) => fn(row.reduce(...) + layer.b[i]))`.",
        "After the loop: `return a.map(v => Math.round(v * 1e4) / 1e4)`.",
      ],
      tests: [
        { description: "single linear layer", call: "forward([1, 1], [{ W: [[1, 1]], b: [0], activation: 'none' }])", expected: [2] },
        { description: "sigmoid of 0 is 0.5", call: "forward([0], [{ W: [[3]], b: [0], activation: 'sigmoid' }])", expected: [0.5] },
        { description: "relu hidden layer then linear output", call: "forward([1, -1], [{ W: [[1, 0], [0, 1]], b: [0, 0], activation: 'relu' }, { W: [[2, 2]], b: [1], activation: 'none' }])", expected: [3] },
        { description: "XOR network on [1,0] (step approximated by steep sigmoid)", call: "forward([1, 0], [{ W: [[20, 20], [20, 20]], b: [-10, -30], activation: 'sigmoid' }, { W: [[20, -40]], b: [-10], activation: 'sigmoid' }])", expected: [1], hidden: true },
      ],
      solution: `function forward(x, layers) {
  const fns = {
    relu: (z) => Math.max(0, z),
    sigmoid: (z) => 1 / (1 + Math.exp(-z)),
    none: (z) => z,
  };
  let a = x;
  for (const layer of layers) {
    const f = fns[layer.activation];
    a = layer.W.map((row, i) => f(row.reduce((s, w, j) => s + w * a[j], 0) + layer.b[i]));
  }
  return a.map((v) => Math.round(v * 1e4) / 1e4);
}`,
      explanation: "A forward pass is just repeated `activation(W·a + b)`. The hidden test reuses the XOR construction from the examples, replacing the step function with a steep sigmoid: that smooth version is what makes gradient-based training (next lesson) possible.",
    },
  ],

  quiz: [
    {
      id: "aif-q-neuron-output",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What does this neuron output?",
      code: { language: "javascript", code: `const x = [2, 3];\nconst w = [0.5, -1];\nconst b = 1;\nconst z = x[0] * w[0] + x[1] * w[1] + b;\nconsole.log(Math.max(0, z));` },
      options: ["-1", "0", "1", "2"],
      answer: 1,
      optionNotes: ["That is `z`; ReLU clips negatives to 0.", null, null, null],
      explanation: "`z = 2·0.5 + 3·(−1) + 1 = −1`, and ReLU outputs `max(0, −1) = 0`.",
    },
    {
      id: "aif-q-linear-collapse",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "A 10-layer network with no activation functions can represent functions that a single linear layer cannot.",
      answer: false,
      explanation: "Composing linear maps yields a linear map, so the 10 layers collapse into one. Non-linearities are what give depth its power.",
    },
    {
      id: "aif-q-params",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "A dense layer maps 3 inputs to 4 outputs. How many parameters does it have?",
      options: ["7", "12", "16", "15"],
      answer: 2,
      optionNotes: ["That adds sizes instead of multiplying.", "That forgets the 4 biases.", null, "Biases are one per output neuron (4), not per input (3)."],
      explanation: "`3 × 4 = 12` weights plus `4` biases = 16.",
    },
    {
      id: "aif-q-xor",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Your single-neuron classifier never exceeds 75% accuracy on XOR-like data no matter how long you train. What is the most effective fix?",
      options: ["Train for more epochs", "Increase the learning rate", "Add a hidden layer with a non-linear activation", "Use a larger bias"],
      answer: 2,
      explanation: "The data is not linearly separable, so no single linear boundary can exceed 3 of 4 correct. A hidden layer creates new features in which the classes become separable.",
    },
    {
      id: "aif-q-activations",
      format: "multiple",
      category: "concept",
      difficulty: "easy",
      prompt: "Which are commonly used activation functions? (Select all that apply)",
      options: ["ReLU", "Sigmoid", "GELU", "Mean squared error", "Tanh"],
      answers: [0, 1, 2, 4],
      optionNotes: [null, null, null, "MSE is a loss function, not an activation.", null],
      explanation: "ReLU, sigmoid, tanh and GELU transform a neuron's pre-activation. MSE measures prediction error during training.",
    },
    {
      id: "aif-q-forward-name",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Computing a network's output by sending the input through each layer in turn is called the ____ pass.",
      accepted: ["forward", "forward pass"],
      explanation: "The forward pass produces predictions; the backward pass (backpropagation) computes gradients for training.",
    },
  ],

  recap: [
    "A neuron computes `activation(w·x + b)`.",
    "A dense layer is a matrix-vector product plus bias, followed by an element-wise activation.",
    "Non-linear activations are what make depth useful; without them layers collapse into one.",
    "A single perceptron only separates data with a line; hidden layers learn features that make XOR-like problems separable.",
    "Parameters per dense layer = `in × out + out`; LLMs stack many such layers to reach billions.",
  ],

  flashcards: [
    { id: "aif-fc-neuron", kind: "definition", front: "Formula of an artificial neuron", back: "`output = activation(Σ wᵢxᵢ + b)`" },
    { id: "aif-fc-relu", kind: "syntax", front: "ReLU in JavaScript", back: "`const relu = (z) => Math.max(0, z);`" },
    { id: "aif-fc-xor", kind: "concept", front: "Why does XOR need a hidden layer?", back: "It is not linearly separable; a hidden layer re-represents inputs so one line can split them." },
    { id: "aif-fc-params", kind: "interview", front: "Parameters in a dense layer from n inputs to m outputs?", back: "`n·m` weights + `m` biases." },
    { id: "aif-fc-zero-init", kind: "mistake", front: "Why not initialise all weights to zero?", back: "Neurons stay identical (symmetry) and learn the same thing; use small random values." },
  ],

  references: [
    { label: "3Blue1Brown: Neural networks (visual series)", url: "https://www.3blue1brown.com/topics/neural-networks" },
    { label: "PyTorch docs: torch.nn.Linear", url: "https://pytorch.org/docs/stable/generated/torch.nn.Linear.html" },
    { label: "Deep Learning book, Ch. 6: Deep Feedforward Networks", url: "https://www.deeplearningbook.org/contents/mlp.html" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 3: Training deep networks                                           */
/* -------------------------------------------------------------------------- */

const trainingDeepNetworks: Lesson = {
  slug: "training-deep-networks",
  title: "Training Deep Networks: Loss, Backpropagation and Gradient Descent",
  level: "intermediate",
  minutes: 40,
  summary: "How neural networks learn: loss functions, the chain rule, backpropagation, learning rates, mini-batches and epochs, with a network trained from scratch on XOR.",
  objectives: [
    "Choose between mean squared error and cross-entropy loss",
    "Apply the chain rule to compute gradients through a small network",
    "Verify analytic gradients with a numerical gradient check",
    "Explain learning rate, batch size and epochs and their trade-offs",
    "Explain why deep learning needed large data, GPUs and tricks like residual connections",
  ],
  keyConcepts: ["Cross-entropy loss", "Softmax", "Chain rule", "Backpropagation", "Learning rate", "Mini-batch SGD", "Epoch", "Adam optimiser", "Vanishing gradients"],

  what: `**Training** a neural network means finding weights that make its loss small on the training data. It repeats four steps millions of times:

1. **Forward pass:** compute predictions for a batch of examples.
2. **Loss:** measure how wrong they are with a single number.
3. **Backward pass (backpropagation):** compute the gradient of the loss with respect to *every* weight, using the chain rule from calculus.
4. **Update:** move every weight a small step against its gradient (gradient descent, or a refinement such as **Adam**).

**Deep learning** is this procedure applied to networks with many layers, large datasets and specialised hardware. LLM pre-training is the same loop where the loss is "how surprised was the model by the actual next token".`,

  why: `Backpropagation is what makes neural networks practical: it computes millions or billions of gradients for roughly the cost of **two extra forward passes**, instead of nudging each weight separately. Without it there would be no deep learning and no LLMs.

For an application engineer this knowledge pays off when you read model cards and papers ("trained for 2 epochs with AdamW, cosine learning-rate schedule"), consider **fine-tuning** a model on your own data, debug a fine-tuning run whose loss explodes, or reason about why models confidently reproduce patterns from their training distribution.`,

  how: `**Loss functions.** Regression uses mean squared error. Classification (and next-token prediction) uses **cross-entropy**: the network outputs scores (*logits*), **softmax** converts them to probabilities, and the loss is \`-log(p_correct)\`. A confident correct prediction costs almost 0; a confident wrong one costs a lot.

**Chain rule.** A network is a chain of functions: \`loss(f3(f2(f1(x))))\`. The derivative of the loss with respect to an early weight is the product of the local derivatives along the path: \`dL/dw1 = dL/df3 · df3/df2 · df2/df1 · df1/dw1\`.

**Backpropagation** evaluates that product efficiently. The forward pass stores every intermediate value; the backward pass starts at the loss with gradient 1 and walks the layers **in reverse**, multiplying by each layer's local derivative and passing the result to the layer below. Each weight's gradient is then "upstream gradient × its input".

**Optimisation.** Using all data per step is expensive, so we use **mini-batches** (e.g. 32–4,096 examples; LLMs use millions of tokens per batch). One full pass over the dataset is an **epoch**. The **learning rate** scales each step; optimisers like Adam adapt it per parameter using running averages of gradients.`,

  subtopics: [
    {
      title: "Softmax and cross-entropy",
      body: `Softmax turns a vector of logits into probabilities that sum to 1: \`p_i = e^{z_i} / Σ_j e^{z_j}\`. Cross-entropy then penalises low probability on the correct class: \`L = -log(p_correct)\`.

Next-token prediction in an LLM is exactly this, over a vocabulary of tens of thousands of tokens. The average cross-entropy over a text, exponentiated, is called **perplexity**: a perplexity of 10 means the model was, on average, as uncertain as choosing uniformly among 10 tokens. Softmax temperature, which reshapes these probabilities at generation time, is covered in the Sampling lesson.`,
      code: {
        language: "javascript",
        code: `const softmax = (z) => {
  const m = Math.max(...z);                // subtract max for numerical stability
  const e = z.map((v) => Math.exp(v - m));
  const s = e.reduce((a, b) => a + b, 0);
  return e.map((v) => v / s);
};
const p = softmax([2, 1, 0]);
console.log(p.map((v) => v.toFixed(3)), "loss if class 0:", (-Math.log(p[0])).toFixed(3));
// [ '0.665', '0.245', '0.090' ] loss if class 0: 0.408`,
      },
    },
    {
      title: "Backpropagation and the chain rule",
      body: `For a neuron \`y = σ(w·x + b)\` with loss \`L = (y - t)²\`:

- \`dL/dy = 2(y - t)\`
- \`dy/dz = σ(z)(1 - σ(z))\` (derivative of sigmoid)
- \`dz/dw = x\`, \`dz/db = 1\`

So \`dL/dw = 2(y - t) · y(1 - y) · x\`. Frameworks build a **computation graph** during the forward pass and apply this automatically (*automatic differentiation*, \`loss.backward()\` in PyTorch). A **numerical gradient check** (\`(L(w+h) - L(w-h)) / 2h\`) is the standard way to verify hand-written gradients.`,
    },
    {
      title: "Learning rate, batches and epochs",
      body: `- **Learning rate** too high → loss oscillates or explodes to \`NaN\`; too low → painfully slow. Schedules usually **warm up** then **decay** it.
- **Batch size** trades noise for cost: small batches give noisy gradients (which can help generalisation), large batches use hardware efficiently.
- **Epochs**: classic models train for many epochs; LLM pre-training sees most data about once, while fine-tuning typically runs 1–5 epochs to avoid overfitting a small dataset.
- **Adam/AdamW** keep per-parameter running means of the gradient and its square, giving each weight its own effective step size. AdamW is the default for transformers.`,
    },
    {
      title: "Why depth works now: data, compute and stability tricks",
      body: `Neural networks are old (1950s–80s), but deep ones only took off around 2012 because three things arrived together: **large datasets** (ImageNet, the web), **GPUs** that perform thousands of multiply-adds in parallel, and **training tricks** that keep gradients healthy across many layers.

Gradients are products of many local derivatives; if those are mostly < 1 (sigmoid saturation) they **vanish**, if > 1 they **explode**. Remedies: ReLU-family activations, careful initialisation, **normalisation layers** (batch norm, layer norm), **residual connections** (\`x + f(x)\`, giving gradients a shortcut) and **gradient clipping**. Transformers rely on residuals and layer norm, as described in the Transformer Architecture lesson.`,
    },
  ],

  syntax: {
    body: "In a framework, the whole training loop fits in a few lines. This PyTorch sketch (not runnable here) shows the canonical order of operations:",
    code: {
      language: "python",
      code: `model = MyNetwork()
optimizer = torch.optim.AdamW(model.parameters(), lr=3e-4)
loss_fn = torch.nn.CrossEntropyLoss()

for epoch in range(num_epochs):
    for inputs, targets in dataloader:        # mini-batches
        logits = model(inputs)                # 1. forward pass
        loss = loss_fn(logits, targets)       # 2. loss
        optimizer.zero_grad()                 # clear old gradients
        loss.backward()                       # 3. backpropagation
        optimizer.step()                      # 4. update weights`,
    },
  },

  examples: [
    {
      id: "learning-rate-effect",
      title: "The learning rate decides whether training converges",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Minimise loss(w) = (w - 3)^2, gradient = 2(w - 3). Minimum at w = 3.
function run(lr, steps) {
  let w = 0;
  for (let i = 0; i < steps; i++) {
    w -= lr * 2 * (w - 3);
  }
  return w;
}

for (const lr of [0.01, 0.1, 0.5, 1.1]) {
  const w = run(lr, 20);
  console.log("lr", lr, "-> w after 20 steps:", w.toFixed(3), "loss:", ((w - 3) ** 2).toFixed(3));
}`,
      expectedOutput: `lr 0.01 -> w after 20 steps: 0.997 loss: 4.011
lr 0.1 -> w after 20 steps: 2.965 loss: 0.001
lr 0.5 -> w after 20 steps: 3.000 loss: 0.000
lr 1.1 -> w after 20 steps: -112.013 loss: 13227.944`,
      explanation: "With `lr=0.01` progress is slow; `0.1` converges nicely; `0.5` jumps straight to the minimum for this particular function; `1.1` overshoots further each step and diverges. Real loss surfaces have millions of dimensions with different curvatures, so practitioners tune the learning rate and use schedules and adaptive optimisers.",
    },
    {
      id: "gradient-check",
      title: "Backprop by hand, verified with a numerical gradient",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const sigmoid = (z) => 1 / (1 + Math.exp(-z));

// One neuron, one example: x=2, target t=1
const x = 2, t = 1;
let w = 0.5, b = -1;

function loss(w, b) {
  const y = sigmoid(w * x + b);
  return (y - t) ** 2;
}

// Analytic gradient via the chain rule
const y = sigmoid(w * x + b);
const dL_dy = 2 * (y - t);
const dy_dz = y * (1 - y);
const dL_dw = dL_dy * dy_dz * x;
const dL_db = dL_dy * dy_dz * 1;

// Numerical gradient (central difference)
const h = 1e-5;
const numW = (loss(w + h, b) - loss(w - h, b)) / (2 * h);
const numB = (loss(w, b + h) - loss(w, b - h)) / (2 * h);

console.log("dL/dw analytic", dL_dw.toFixed(5), "numeric", numW.toFixed(5));
console.log("dL/db analytic", dL_db.toFixed(5), "numeric", numB.toFixed(5));

// One gradient-descent step reduces the loss
const before = loss(w, b);
w -= 1.0 * dL_dw;
b -= 1.0 * dL_db;
console.log("loss before", before.toFixed(4), "after", loss(w, b).toFixed(4));`,
      expectedOutput: `dL/dw analytic -0.50000 numeric -0.50000
dL/db analytic -0.25000 numeric -0.25000
loss before 0.2500 after 0.0496`,
      explanation: "The chain rule multiplies three local derivatives: loss w.r.t. output, sigmoid w.r.t. its input, and the weighted sum w.r.t. the weight. The finite-difference check agrees to five decimals, the standard way to test a hand-written backward pass. Stepping against the gradient lowers the loss, which is all training ever does.",
    },
    {
      id: "train-xor",
      title: "Training a 2-2-1 network on XOR with backpropagation",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Seeded PRNG (mulberry32) so the run is reproducible
function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(42);
const sig = (z) => 1 / (1 + Math.exp(-z));

const data = [[[0, 0], 0], [[0, 1], 1], [[1, 0], 1], [[1, 1], 0]];
// Hidden layer: 2 neurons, output: 1 neuron. Random init in [-1, 1].
let W1 = [[rand() * 2 - 1, rand() * 2 - 1], [rand() * 2 - 1, rand() * 2 - 1]];
let b1 = [0, 0];
let W2 = [rand() * 2 - 1, rand() * 2 - 1];
let b2 = 0;
const lr = 0.5;

function forward(x) {
  const h = W1.map((row, i) => sig(row[0] * x[0] + row[1] * x[1] + b1[i]));
  const y = sig(W2[0] * h[0] + W2[1] * h[1] + b2);
  return { h, y };
}

for (let epoch = 0; epoch <= 10000; epoch++) {
  let total = 0;
  for (const [x, t] of data) {
    const { h, y } = forward(x);
    total += (y - t) ** 2;
    // Backward pass: output layer
    const dy = 2 * (y - t) * y * (1 - y);
    // Hidden layer gradients use the OLD W2 values
    const dh = h.map((hv, i) => dy * W2[i] * hv * (1 - hv));
    // Updates (stochastic gradient descent, one example at a time)
    W2 = W2.map((w, i) => w - lr * dy * h[i]);
    b2 -= lr * dy;
    W1 = W1.map((row, i) => row.map((w, j) => w - lr * dh[i] * x[j]));
    b1 = b1.map((b, i) => b - lr * dh[i]);
  }
  if (epoch % 2500 === 0) console.log("epoch", epoch, "loss", (total / 4).toFixed(4));
}
for (const [x, t] of data) {
  console.log(x, "target", t, "prediction", forward(x).y.toFixed(2));
}`,
      expectedOutput: `epoch 0 loss 0.2811
epoch 2500 loss 0.0011
epoch 5000 loss 0.0004
epoch 7500 loss 0.0002
epoch 10000 loss 0.0001
[ 0, 0 ] target 0 prediction 0.01
[ 0, 1 ] target 1 prediction 0.99
[ 1, 0 ] target 1 prediction 0.99
[ 1, 1 ] target 0 prediction 0.01`,
      explanation: "No weights were set by hand: backpropagation discovered hidden features that make XOR separable. Note the order in the backward pass: hidden gradients are computed with the output weights *before* they are updated. Within a few thousand epochs the hidden neurons specialise (with other seeds or learning rates XOR training can stall on a plateau or in a poor local minimum for a while, a common sight in practice). Frameworks automate exactly these computations for networks with billions of weights.",
    },
    {
      id: "minibatch-epochs",
      title: "Real-world: mini-batches, epochs and a validation check",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Fit y = 4x - 2 from 40 noisy points using mini-batch SGD
function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(7);
const points = Array.from({ length: 40 }, (_, i) => {
  const x = i / 20;                         // 0 .. 1.95
  return [x, 4 * x - 2 + (rand() - 0.5) * 0.2];
});
const train = points.filter((_, i) => i % 5 !== 0); // 32 points
const valid = points.filter((_, i) => i % 5 === 0); // 8 points

let w = 0, b = 0;
const lr = 0.1, batchSize = 8, epochs = 60;
const mse = (set) => set.reduce((s, [x, y]) => s + (w * x + b - y) ** 2, 0) / set.length;

let steps = 0;
for (let epoch = 1; epoch <= epochs; epoch++) {
  for (let i = 0; i < train.length; i += batchSize) {
    const batch = train.slice(i, i + batchSize);
    let dw = 0, db = 0;
    for (const [x, y] of batch) {
      const err = w * x + b - y;
      dw += (2 * err * x) / batch.length;
      db += (2 * err) / batch.length;
    }
    w -= lr * dw;
    b -= lr * db;
    steps++;
  }
  if (epoch % 20 === 0) {
    console.log("epoch", epoch, "train", mse(train).toFixed(4), "valid", mse(valid).toFixed(4));
  }
}
console.log("steps:", steps, "w:", w.toFixed(2), "b:", b.toFixed(2));`,
      expectedOutput: `epoch 20 train 0.0152 valid 0.0275
epoch 40 train 0.0035 valid 0.0035
epoch 60 train 0.0035 valid 0.0029
steps: 240 w: 4.00 b: -2.00`,
      explanation: "32 training points in batches of 8 means 4 update steps per epoch, so 60 epochs = 240 steps. Monitoring a **validation** loss alongside training loss is how you decide when to stop; here both converge to the noise level because a line is the right model. LLM training logs report the same quantities: tokens per step, steps, training loss and validation loss.",
    },
  ],

  internals: `### Automatic differentiation

Frameworks implement **reverse-mode automatic differentiation**. During the forward pass each operation records its inputs on a *tape* (the computation graph). \`backward()\` walks the tape in reverse, calling each operation's local gradient rule. Cost: about 2× the forward pass in FLOPs, plus the **memory** to keep activations until the backward pass needs them. That activation memory, not the weights, often limits batch size; *gradient checkpointing* recomputes some activations to save memory.

### Training compute for LLMs

A common rule of thumb is that training costs roughly **6 × parameters × training tokens** FLOPs (2 for the forward pass, 4 for the backward pass). A 7-billion-parameter model trained on 2 trillion tokens needs about \`6 × 7e9 × 2e12 ≈ 8.4e22\` FLOPs, which is why pre-training happens on clusters of thousands of accelerators for weeks, while fine-tuning a small adapter (LoRA) can run on a single GPU.

### Fine-tuning variants

- **Full fine-tuning** updates all weights: expensive, risks *catastrophic forgetting*.
- **Parameter-efficient fine-tuning (PEFT)** such as **LoRA** freezes the base model and trains small low-rank matrices added to some layers.
- Most application teams get further with **prompting and retrieval** first (later modules), fine-tuning only for style, format or narrow tasks.

> [!NOTE]
> Because training minimises loss on the training distribution, a model learns to produce *plausible* continuations, not *verified* facts. This is the root of hallucination, discussed in the Hallucinations and Guardrails lesson.`,

  mistakes: [
    {
      title: "Updating weights before computing all gradients",
      explanation: "In backprop, the gradient for a lower layer depends on the weights of the layer above. Updating the upper weights first and then using them to compute lower gradients gives wrong results. Compute every gradient first, then apply all updates.",
      wrong: { language: "javascript", code: `W2 = W2.map((w, i) => w - lr * dy * h[i]);\nconst dh = h.map((hv, i) => dy * W2[i] * hv * (1 - hv)); // uses NEW W2` },
      right: { language: "javascript", code: `const dh = h.map((hv, i) => dy * W2[i] * hv * (1 - hv)); // uses OLD W2\nW2 = W2.map((w, i) => w - lr * dy * h[i]);` },
    },
    {
      title: "Computing softmax without subtracting the maximum",
      explanation: "`Math.exp(1000)` is `Infinity`, so naive softmax on large logits returns `NaN`. Subtracting the maximum logit first leaves the result mathematically unchanged and keeps numbers in range.",
      wrong: { language: "javascript", code: `const e = z.map(Math.exp); // Math.exp(1000) === Infinity` },
      right: { language: "javascript", code: `const m = Math.max(...z);\nconst e = z.map((v) => Math.exp(v - m));` },
    },
    {
      title: "Forgetting to reset gradients between steps",
      explanation: "Frameworks such as PyTorch *accumulate* gradients into `.grad` on each `backward()`. Without `optimizer.zero_grad()` each step uses the sum of all previous gradients and training diverges.",
    },
    {
      title: "Judging training by training loss alone",
      explanation: "A falling training loss proves only that the model fits the training data. Track validation loss (and, for LLM work, task-specific evaluations) to detect overfitting.",
    },
  ],

  bestPractices: [
    "Overfit a tiny batch first: if the model cannot reach near-zero loss on 10 examples, there is a bug.",
    "Verify custom gradients with a numerical gradient check before trusting them.",
    "Start from a known-good learning rate for the optimiser (e.g. around 1e-3 for Adam on small models, lower for fine-tuning large ones) and use warm-up plus decay.",
    "Log training and validation loss every N steps and save checkpoints so you can roll back to the best one.",
    "Seed every source of randomness (initialisation, shuffling, dropout) to make runs reproducible.",
  ],

  interview: [
    {
      question: "Explain backpropagation in two or three sentences.",
      answer: "Backpropagation computes the gradient of the loss with respect to every weight by applying the chain rule from the output layer backwards. The forward pass caches intermediate values; the backward pass multiplies each layer's local derivative by the gradient flowing from above and passes the product down. It costs roughly the same order as the forward pass, which makes training large networks feasible.",
      level: "intermediate",
    },
    {
      question: "Why is cross-entropy preferred over MSE for classification?",
      answer: "Cross-entropy with softmax gives large gradients when the model is confidently wrong (the gradient w.r.t. logits is simply `p - onehot`), so learning does not stall. MSE on sigmoid/softmax outputs produces tiny gradients in saturated regions. Cross-entropy is also the negative log-likelihood, which has a clean probabilistic interpretation.",
      level: "intermediate",
    },
    {
      question: "What are vanishing and exploding gradients and how are they mitigated?",
      answer: "Backprop multiplies many local derivatives. If they are consistently below 1 the gradient shrinks exponentially with depth (vanishing) and early layers stop learning; if above 1 it grows (exploding) and training diverges. Mitigations: ReLU-family activations, careful initialisation, normalisation layers, residual connections and gradient clipping.",
      level: "advanced",
    },
    {
      question: "What is the difference between an epoch, a batch and a step?",
      answer: "A batch is the subset of examples used to compute one gradient estimate. A step is one parameter update from one batch. An epoch is one full pass over the training set, so steps per epoch = dataset size / batch size.",
      level: "beginner",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "aif-cross-entropy",
      title: "Softmax cross-entropy",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `crossEntropy(logits, target)` that applies a numerically stable softmax to the `logits` array and returns `-ln(p[target])`, rounded to 4 decimals (`Math.round(v * 1e4) / 1e4`).",
      requirements: ["Subtract the maximum logit before exponentiating", "Use the natural logarithm", "Round the result to 4 decimals"],
      input: "crossEntropy([0, 0], 0)",
      expectedOutput: "0.6931",
      starter: `function crossEntropy(logits, target) {
  // softmax, then -log(probability of target)
  return 0;
}
`,
      hints: [
        "Softmax: `exps = logits.map(z => Math.exp(z - max))`, divide by their sum.",
        "Loss: `-Math.log(probs[target])`, then round.",
      ],
      tests: [
        { description: "two equal logits: ln 2", call: "crossEntropy([0, 0], 0)", expected: 0.6931 },
        { description: "softmax([2,1,0]) class 0", call: "crossEntropy([2, 1, 0], 0)", expected: 0.4076 },
        { description: "confidently wrong is expensive", call: "crossEntropy([5, 0], 1)", expected: 5.0067 },
        { description: "huge logits stay finite", call: "crossEntropy([1000, 1000], 1)", expected: 0.6931, hidden: true },
      ],
      solution: `function crossEntropy(logits, target) {
  const max = Math.max(...logits);
  const exps = logits.map((z) => Math.exp(z - max));
  const sum = exps.reduce((a, b) => a + b, 0);
  const p = exps[target] / sum;
  return Math.round(-Math.log(p) * 1e4) / 1e4;
}`,
      explanation: "Subtracting the max keeps `Math.exp` from overflowing without changing the probabilities. The loss is small when the target gets high probability and grows without bound as that probability approaches 0, which is exactly the signal next-token training uses.",
    },
    {
      kind: "code",
      id: "aif-train-linear",
      title: "Train a linear model with gradient descent",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `trainLinear(data, lr, epochs)` where `data` is an array of `[x, y]` pairs. Start with `w = 0, b = 0`, run full-batch gradient descent on mean squared error for `epochs` steps, and return `{ w, b }` with both rounded to 2 decimals.",
      requirements: ["Full-batch gradients: average over all points each step", "Gradient of MSE: dw = mean(2·err·x), db = mean(2·err)", "Return values rounded to 2 decimals"],
      input: "trainLinear([[1,3],[2,5],[3,7],[4,9]], 0.05, 2000)",
      expectedOutput: "{ w: 2, b: 1 }",
      starter: `function trainLinear(data, lr, epochs) {
  let w = 0;
  let b = 0;
  // repeat: compute dw, db over all points; update w and b
  return { w, b };
}
`,
      hints: [
        "Inside each epoch, reset `dw` and `db` to 0 and loop over points: `err = w * x + b - y`.",
        "Accumulate `2 * err * x / n` into dw and `2 * err / n` into db, then `w -= lr * dw; b -= lr * db`.",
        "Round at the end: `Math.round(w * 100) / 100`.",
      ],
      tests: [
        { description: "learns y = 2x + 1", call: "trainLinear([[1,3],[2,5],[3,7],[4,9]], 0.05, 2000)", expected: { w: 2, b: 1 } },
        { description: "learns y = -x + 4", call: "trainLinear([[0,4],[1,3],[2,2],[3,1]], 0.05, 3000)", expected: { w: -1, b: 4 } },
        { description: "zero epochs leaves the initial values", call: "trainLinear([[1,1]], 0.1, 0)", expected: { w: 0, b: 0 } },
        { description: "learns y = 0.5x", call: "trainLinear([[2,1],[4,2],[6,3]], 0.02, 5000)", expected: { w: 0.5, b: 0 }, hidden: true },
      ],
      solution: `function trainLinear(data, lr, epochs) {
  let w = 0;
  let b = 0;
  const n = data.length;
  for (let e = 0; e < epochs; e++) {
    let dw = 0;
    let db = 0;
    for (const [x, y] of data) {
      const err = w * x + b - y;
      dw += (2 * err * x) / n;
      db += (2 * err) / n;
    }
    w -= lr * dw;
    b -= lr * db;
  }
  return { w: Math.round(w * 100) / 100, b: Math.round(b * 100) / 100 + 0 };
}`,
      explanation: "This is the whole training loop in miniature: forward (prediction), loss gradient, update. The `+ 0` normalises a possible `-0` from rounding tiny negative numbers. Full-batch GD is fine for 4 points; with millions of examples you would switch to mini-batches.",
    },
    {
      kind: "code",
      id: "aif-numeric-grad",
      title: "Numerical gradient checker",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `numericalGradient(f, x)` that estimates the derivative of a one-argument function `f` at `x` using the central difference `(f(x + h) - f(x - h)) / (2h)` with `h = 1e-5`, rounded to 4 decimals.",
      requirements: ["Use the central difference, not a one-sided difference", "Use h = 1e-5", "Round to 4 decimals"],
      input: "numericalGradient((x) => x * x, 3)",
      expectedOutput: "6",
      starter: `function numericalGradient(f, x) {
  return 0;
}
`,
      hints: ["Evaluate `f` twice: slightly above and slightly below `x`.", "`Math.round(g * 1e4) / 1e4` gives 4 decimals."],
      tests: [
        { description: "d/dx x² at 3 = 6", call: "numericalGradient((x) => x * x, 3)", expected: 6 },
        { description: "d/dx (x-3)² at 0 = -6", call: "numericalGradient((x) => (x - 3) ** 2, 0)", expected: -6 },
        { description: "sigmoid slope at 0 = 0.25", call: "numericalGradient((z) => 1 / (1 + Math.exp(-z)), 0)", expected: 0.25 },
        { description: "constant function has 0 slope", call: "numericalGradient(() => 7, 1)", expected: 0, hidden: true },
      ],
      solution: `function numericalGradient(f, x) {
  const h = 1e-5;
  const g = (f(x + h) - f(x - h)) / (2 * h);
  return Math.round(g * 1e4) / 1e4 + 0;
}`,
      explanation: "The central difference has error proportional to `h²`, much smaller than the one-sided `(f(x+h) - f(x))/h`. It is far too slow for training (two evaluations per parameter) but perfect for testing a backward pass on a few weights.",
    },
  ],

  quiz: [
    {
      id: "aif-q-backprop-order",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "In which order does backpropagation compute gradients?",
      options: ["From the input layer to the output layer", "From the output (loss) back to the input layer", "All layers independently in parallel", "Randomly, one weight at a time"],
      answer: 1,
      optionNotes: ["That is the forward pass.", null, "Each layer needs the gradient from the layer above it.", "That would be a numerical approach and far too slow."],
      explanation: "The chain rule needs the upstream gradient, so computation starts at the loss and flows backwards through the layers.",
    },
    {
      id: "aif-q-lr-diverge",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "During fine-tuning, the loss jumps around and becomes `NaN` after 50 steps. What is the first thing to try?",
      options: ["Increase the learning rate", "Lower the learning rate (and/or add gradient clipping)", "Remove the validation set", "Train for more epochs"],
      answer: 1,
      explanation: "Exploding loss is the classic symptom of steps that are too large. Lowering the learning rate, adding warm-up or clipping gradients usually fixes it.",
    },
    {
      id: "aif-q-steps",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "A dataset has 10,000 examples, batch size is 100, and you train for 3 epochs. How many optimiser steps run?",
      options: ["100", "300", "3,000", "30,000"],
      answer: 1,
      explanation: "`10,000 / 100 = 100` steps per epoch × 3 epochs = 300 steps.",
    },
    {
      id: "aif-q-ce",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Cross-entropy loss for one example is 0 when the model assigns probability 1 to the correct class.",
      answer: true,
      explanation: "`-log(1) = 0`. The loss grows as the probability of the correct class falls.",
    },
    {
      id: "aif-q-bug",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "This PyTorch loop trains badly and the loss explodes. What is the bug?",
      code: { language: "python", code: `for x, y in loader:\n    loss = loss_fn(model(x), y)\n    loss.backward()\n    optimizer.step()` },
      options: ["`backward()` must be called after `step()`", "Gradients are never zeroed, so they accumulate across steps", "The loss must be computed before the forward pass", "`step()` should be called once per epoch"],
      answer: 1,
      explanation: "PyTorch accumulates into `.grad`. Without `optimizer.zero_grad()` before `backward()`, each step applies the sum of all previous gradients.",
    },
    {
      id: "aif-q-depth",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which techniques help train very deep networks? (Select all that apply)",
      options: ["Residual connections", "Normalisation layers (e.g. layer norm)", "Sigmoid activations in every hidden layer", "Gradient clipping", "Careful weight initialisation"],
      answers: [0, 1, 3, 4],
      optionNotes: [null, null, "Sigmoids saturate and worsen vanishing gradients.", null, null],
      explanation: "Residuals, normalisation, clipping and good initialisation all keep gradients well-scaled across many layers.",
    },
  ],

  recap: [
    "Training loop: forward → loss → backward (backprop) → update; repeat over mini-batches and epochs.",
    "Cross-entropy over softmax probabilities is the loss for classification and next-token prediction.",
    "Backprop applies the chain rule from the loss backwards, caching forward values.",
    "The learning rate is the most important hyperparameter: too high diverges, too low crawls.",
    "Deep learning works thanks to data, GPUs, and stability tricks such as residuals and normalisation.",
  ],

  flashcards: [
    { id: "aif-fc-backprop", kind: "definition", front: "What is backpropagation?", back: "Applying the chain rule backwards through the network to get the loss gradient for every weight." },
    { id: "aif-fc-ce", kind: "syntax", front: "Cross-entropy for one example", back: "`L = -log(softmax(logits)[target])`" },
    { id: "aif-fc-epoch", kind: "concept", front: "Epoch vs step", back: "Step = one update from one batch. Epoch = one full pass over the training data." },
    { id: "aif-fc-zero-grad", kind: "mistake", front: "PyTorch loss explodes, `zero_grad()` missing. Why?", back: "Gradients accumulate across `backward()` calls, so each step uses stale summed gradients." },
    { id: "aif-fc-6nd", kind: "interview", front: "Rule of thumb for transformer training compute", back: "≈ 6 × parameters × training tokens FLOPs." },
  ],

  references: [
    { label: "CS231n: Backpropagation, intuitions", url: "https://cs231n.github.io/optimization-2/" },
    { label: "PyTorch tutorial: Optimizing model parameters", url: "https://pytorch.org/tutorials/beginner/basics/optimization_tutorial.html" },
    { label: "Kingma & Ba (2014): Adam", url: "https://arxiv.org/abs/1412.6980" },
    { label: "He et al. (2015): Deep Residual Learning", url: "https://arxiv.org/abs/1512.03385" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Module                                                                     */
/* -------------------------------------------------------------------------- */

const aiFoundations: Module = {
  slug: "ai-foundations",
  title: "AI, Machine Learning and Neural Network Foundations",
  level: "beginner",
  introduction: `Before tokens, transformers and prompts, you need the mental model every LLM is built on: a function with adjustable parameters, fitted to data by minimising a loss with gradient descent. This module builds that model from the ground up with small JavaScript simulations you can run and modify: a linear regression, a k-nearest-neighbour classifier, a perceptron, a multi-layer network and a full backpropagation training loop.`,
  objectives: [
    "Place AI, ML, deep learning and LLMs in relation to each other",
    "Explain supervised, unsupervised, self-supervised and reinforcement learning",
    "Compute a neural network's forward pass and count its parameters",
    "Train small models with gradient descent and backpropagation, and evaluate them on held-out data",
  ],
  lessons: [aiAndMachineLearning, neuralNetworks, trainingDeepNetworks],
  quiz: [
    {
      id: "aif-m-selfsup",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Where do the labels come from when pre-training an LLM?",
      options: ["Human annotators label each sentence", "The next token in the training text itself", "A reward model", "Random noise"],
      answer: 1,
      explanation: "Pre-training is self-supervised: each position's label is simply the token that follows it in the text.",
    },
    {
      id: "aif-m-nonlinear",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Non-linear activation functions are what allow stacked layers to represent more than a single linear layer can.",
      answer: true,
      explanation: "Without them, the composition of layers is still linear.",
    },
    {
      id: "aif-m-overfit",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Your classifier scores 99% on training data and 61% on the test set. Which action is **least** likely to help?",
      options: ["Collect more training data", "Use a smaller model or add regularisation", "Train for many more epochs", "Stop training earlier based on validation loss"],
      answer: 2,
      optionNotes: ["More data reduces overfitting.", "Less capacity reduces memorisation.", null, "Early stopping is a standard remedy."],
      explanation: "The model is overfitting; training longer typically makes it memorise even more.",
    },
    {
      id: "aif-m-params",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "An MLP has layers 4 → 8 → 2. How many parameters does it have in total?",
      options: ["48", "50", "58", "64"],
      answer: 2,
      explanation: "Layer 1: `4×8 + 8 = 40`. Layer 2: `8×2 + 2 = 18`. Total 58.",
    },
    {
      id: "aif-m-chain",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Backpropagation is an efficient application of which rule from calculus? (two words)",
      accepted: ["chain rule", "the chain rule"],
      explanation: "The gradient through composed functions is the product of local derivatives: the chain rule.",
    },
    {
      id: "aif-m-order",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which steps belong to every training iteration? (Select all that apply)",
      options: ["Forward pass", "Compute loss", "Backward pass", "Parameter update", "Evaluate on the test set"],
      answers: [0, 1, 2, 3],
      optionNotes: [null, null, null, null, "The test set is used once at the end, not every iteration."],
      explanation: "Forward, loss, backward and update form the loop; evaluation on held-out data happens periodically (validation) or once (test).",
    },
  ],
  assignment: {
    title: "Train and evaluate a tiny classifier from scratch",
    brief: "Build a complete, dependency-free ML pipeline in JavaScript: generate a 2-D dataset with two classes arranged in a pattern that is not linearly separable (for example, points inside vs outside a circle), split it, train a 2-layer network with backpropagation, and report honest metrics.",
    requirements: [
      "Generate at least 200 points with a seeded PRNG and label them by a non-linear rule",
      "Split into train/validation/test (e.g. 70/15/15) after shuffling",
      "Implement a 2 → H → 1 network with sigmoid or ReLU hidden units and cross-entropy (or MSE) loss",
      "Train with mini-batch gradient descent and log training and validation loss every N epochs",
      "Report final accuracy on the test set only once, after choosing hyperparameters on validation",
    ],
    acceptanceCriteria: [
      "Test accuracy is above 90% for a sufficiently large hidden layer",
      "A logistic-regression baseline (no hidden layer) is included and performs clearly worse",
      "A numerical gradient check confirms at least one hand-computed gradient",
      "Re-running with the same seed reproduces the same numbers",
    ],
    stretchGoals: [
      "Plot decision boundaries as an ASCII grid",
      "Compare learning rates and batch sizes in a small table",
      "Implement the Adam optimiser and compare convergence speed",
    ],
  },
  summary: [
    "ML fits parameters to data by minimising a loss; evaluation must use held-out data.",
    "Neural networks stack `activation(W·x + b)` layers; non-linearity makes depth useful.",
    "Backpropagation computes all gradients efficiently with the chain rule; gradient descent applies them.",
    "LLMs are this same machinery at massive scale, trained self-supervised on next-token prediction.",
  ],
};

export default aiFoundations;
