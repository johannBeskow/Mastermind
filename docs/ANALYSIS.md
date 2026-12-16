# Solver analysis: max parts + bounded exact search vs. Knuth's minimax

This document describes the strategy used by the in-game helper, states the properties it relies on, and compares it with Knuth's 1976 minimax algorithm.

**Scope.** The helper is **not a globally optimal Mastermind solver.** It is a constrained expected-cost optimizer with four constraints:

- it minimizes the expected number of guesses only over a restricted set of candidate guesses (the top 60 by max parts at each node, §3.3);
- it is depth-limited to Knuth's worst case (§3.4);
- it opens with a heuristic (max parts) instead of an exact solution;
- its worst-case performance from the opening onward is verified empirically, by exhaustive simulation, not proven.

The results below show how close that comes to the true optimum. The design goal was fast, near-optimal answers in the browser while a person learns the game, not a proof of optimality. All the numbers come from exhaustive simulation against every possible secret code, except the Koyama & Lai optimum, which is quoted from their paper. `npm test` reproduces them: `tests/simulation.test.ts` implements Knuth, max parts and max entropy as baselines, and checks every decision the helper makes against the rules described here.

---

## 1. Formal model

**Codes.** For $n$ pegs and $k$ colors, the code space is

$$\mathcal{C} = \{0,\dots,k-1\}^n, \qquad N = |\mathcal{C}| = k^n,$$

or, when repetitions are not allowed, the $k!/(k-n)!$ codes whose pegs are all distinct. The classic game is $n=4$, $k=6$, so $N = 1296$.

**Response.** For a guess $g$ and a secret $s$, let $\#_c(x)$ be the number of pegs of color $c$ in $x$. The response is $\kappa(g,s) = (b,w)$ with

$$b = \sum_{i=1}^{n} [\,g_i = s_i\,], \qquad w = \sum_{c=0}^{k-1} \min\big(\#_c(g), \#_c(s)\big) - b.$$

Here $b$ counts the pegs with the right color in the right position and $w$ the pegs with the right color in the wrong position. Since $b + w \le n$ and $(n-1, 1)$ can never occur, the set $\mathcal{R}$ of possible responses has

$$|\mathcal{R}| = \frac{(n+1)(n+2)}{2} - 1$$

elements, which is 14 for $n = 4$. Exactly one of them, $(n,0)$, means the code was cracked. The other $|\mathcal{R}| - 1 = 13$ are non-winning responses.

**Consistent set.** After guesses $g_1,\dots,g_t$ with responses $r_1,\dots,r_t$, the secrets still possible are

$$S_t = \{\, s \in \mathcal{C} : \kappa(g_j, s) = r_j \ \ \forall j \le t \,\}.$$

**Partition.** A guess $g$ splits a set $S$ into the classes

$$S_r(g) = \{\, s \in S : \kappa(g,s) = r \,\}, \qquad r \in \mathcal{R}.$$

Two quantities matter here:

- $p(g,S)$, the number of non-empty classes;
- $\delta(g,S) = [\,g \in S\,]$, which is 1 if $g$ could itself be the secret. When it is 1, the class $S_{(n,0)}(g) = \{g\}$ is the immediate win.

**Strategies and cost.** A strategy is a decision tree. Each node holds a guess, and each response leads to a child node. For a secret $s$, let $\operatorname{depth}_T(s)$ be the number of guesses the tree $T$ makes before it plays $s$ (that last guess included). We measure two things:

$$\text{worst case } D(T) = \max_{s} \operatorname{depth}_T(s), \qquad \text{expected case } E(T) = \frac{1}{N}\sum_{s} \operatorname{depth}_T(s).$$

It is convenient to work with the *total cost* $C(T) = N \cdot E(T)$, the sum of guesses over all secrets.

---

## 2. Knuth's algorithm (1976)

At each turn Knuth picks the guess that minimizes the size of the largest class, choosing among **all** codes, not only the consistent ones:

$$g^{K}(S) = \arg\min_{g \in \mathcal{C}} \ \max_{r \neq (n,0)} |S_r(g)|.$$

Ties are broken by preferring $g \in S$, then the lowest code in lexicographic order. If $|S| \le 2$, the first element of $S$ is played. In 4×6 the algorithm opens with 1122 and guarantees that $|S_{t+1}| \le \max_r |S_r(g)|$.

Minimax is a *worst-case* criterion: it only looks at the largest class and ignores how the remaining candidates are spread across the other classes. Two guesses with the same largest class are equal for Knuth, even if one splits the rest into 12 small groups and the other into 3 big ones.

Measured on all 1296 secrets, Knuth's tree has $C = 5801$, $E = 4.476$ and $D = 5$, the same values Knuth reported.

---

## 3. The helper's algorithm

The helper combines a one-step heuristic, used when the consistent set is large, with an exact search that minimizes the expected number of guesses, used when it is small.

### 3.1 A lower bound on the cost of a class

**Lemma 1.** For any strategy, a set of $m \ge 1$ candidates still to be resolved needs at least $2m - 1$ guesses in total, counted over its $m$ secrets.

*Proof.* The next guess is one fixed code, so it can coincide with at most one of the $m$ candidates. That candidate costs at least 1 guess. Each of the other $m-1$ needs at least that guess, which only tells it apart, plus one more guess to play it, so at least 2. The total is at least $1 + 2(m-1) = 2m - 1$. ∎

Applied to every class produced by a guess $g$ on a set $S$, Lemma 1 gives a lower bound on the total cost of playing $g$ now:

$$L(g,S) = |S| + \sum_{r \neq (n,0)} \big(2|S_r(g)| - 1\big) = 3|S| - p(g,S) - \delta(g,S).$$

The last step uses $\sum_{r \ne (n,0)} |S_r| = |S| - \delta$ and that there are $p - \delta$ non-winning classes.

### 3.2 Why "max parts"

**Proposition 2.** Minimizing the one-step lower bound $L(g,S)$ is equivalent to maximizing $p(g,S) + \delta(g,S)$, that is, the number of classes, with a small bonus for consistent guesses.

This follows directly from the closed form above. It gives a principled reason for the *max parts* heuristic (Kooi, 2005), which the helper uses for the opening and whenever $|S| > 300$:

$$g^{P}(S) = \arg\max_{g \in \mathcal{C}} \big(p(g,S),\ \delta(g,S)\big) \quad \text{(lexicographic order, then lowest code).}$$

The helper ranks guesses by $2p + \delta$, which is the same as lexicographic order on $(p, \delta)$. The bound itself weighs $\delta$ as much as one extra class, so the two orders can disagree in rare ties.

The opening shows how the two criteria differ. In 4×6, max parts opens with 1123: it produces all 14 possible classes, but the largest has 276 codes. Knuth's 1122 produces only 13 classes, with a largest class of 256, the minimum over all openings. Knuth optimizes the worst class; max parts optimizes how many classes there are, and on average that pays off.

On its own, max parts reaches $E = 4.373$ but lets the worst case slip to 6, because it does not control the largest class at all. That gap is what the exact phase fixes.

### 3.3 Bounded exact search

For a set $S$ and a depth budget $d$, define the best total cost $C(S,d)$ over trees that solve every secret of $S$ within $d$ guesses:

$$
C(S,d) =
\begin{cases}
\infty & d = 0, \\
1 & |S| = 1,\ d \ge 1, \\
\infty & |S| \ge 2,\ d = 1, \\
3 & |S| = 2,\ d \ge 2, \\
\displaystyle \min_{g \in G_K(S)} \Big( |S| + \sum_{r \neq (n,0)} C\big(S_r(g),\, d-1\big) \Big) & \text{otherwise.}
\end{cases}
$$

The $|S| = 2$ case is exact: playing one of the two candidates costs $1 + 2 = 3$, and Lemma 1 shows no strategy can do better.

$G_K(S)$ is the set of the $K = 60$ best guesses according to the ranking of §3.2. Guesses that are not consistent and produce a single class are dropped, because they give no information.

The search is a depth-first branch and bound:

1. **Pruning.** Candidate $g$ is skipped as soon as $L(g,S) \ge C_{\text{best}}$. The same test is repeated while the classes are being solved: the exact cost of the classes already solved plus Lemma 1's bound for the remaining ones. Classes are solved from largest to smallest, so the expensive ones raise the running cost early.
2. **Memoization.** Results are cached by the pair $(d, S)$. Different move orders that reach the same consistent set reuse the result, and so do later turns of the same game.
3. **Time budget.** If a call exceeds 6 s, the helper falls back to max parts. In practice this only happens after unusual moves; the slowest call measured on the reference tree took 2.2 s.

The suggestion at a node is the $g$ that attains the minimum, and the expected number of guesses left is $C(S,d)/|S|$.

### 3.4 Choosing the depth budget

Let $D_K$ be Knuth's worst case for the configuration (5 for 4×6, measured for every configuration in the table of §5). At turn $t$ the helper first searches with

$$d = \min(D_K - t,\ \text{guesses left in the game}),$$

and only if that is infeasible retries with $d = $ guesses left.

**Proposition 3.** Suppose the player follows the helper from turn 1 and the search at turn $t_0$ returns a finite cost with budget $D_K - t_0$. Then every secret consistent at that point is solved within $D_K$ guesses in total.

*Proof.* A finite $C(S, D_K - t_0)$ comes with a tree of depth at most $D_K - t_0$: the recursion only ever combines finite subtrees whose budget is one less. At the next turn the consistent set is one of the classes $S_r$, and the search runs on it with budget $D_K - t_0 - 1$. That is the same subproblem, same set and same depth, that the parent node already solved. Memoization returns the same subtree, or, after a cache reset, the deterministic search finds it again. By induction the helper keeps playing inside a tree of depth at most $D_K - t_0$. ∎

The one exception is the 6 s time budget: if a search is cut short, the max-parts fallback carries no depth guarantee. This never happens on the reference tree.

The opening (turn 1) is chosen by max parts and is not covered by this argument. Its worst case is verified by the exhaustive simulation: in every configuration the maximum is at most Knuth's. The tests also check, at every exact-search decision, that the depth reported by the search is the depth actually reached in play.

### 3.5 What "near-optimal" means here

Because the search only explores $G_K(S)$, $C(S,d)$ is the optimum over a *restricted* family of trees. It is therefore an upper bound on the true optimum $C^{\ast}(S,d)$. In 4×6 the gap can be measured against the exact optimum computed by Koyama and Lai (1993):

| Strategy (4×6, repetitions allowed) | Total $C$ | Expected $E$ | Worst $D$ |
|---|---:|---:|---:|
| Knuth, minimax (1976) | 5801 | 4.476 | 5 |
| Maximum entropy, measured here | 5722 | 4.415 | 6 |
| Max parts (Kooi, 2005), measured here | 5668 | 4.373 | 6 |
| **Helper: max parts + bounded exact search** | **5632** | **4.346** | **5** |
| Optimum with $D \le 5$ (Koyama & Lai, 1993) | 5626 | 4.341 | 5 |
| Unconstrained optimum (Koyama & Lai, 1993) | 5625 | 4.340 | 6 |

Over all 1296 secrets, the helper uses only **6 guesses more** than the best possible strategy with the same worst case (0.11 %), and **169 fewer than Knuth** (−2.9 %).

---

## 4. Lower bounds

A tree with $|\mathcal{R}| - 1$ non-winning responses can crack at most one secret with its first guess, at most $|\mathcal{R}| - 1$ with its second, and in general at most $(|\mathcal{R}|-1)^{i-1}$ with its $i$-th. For 4×6 that is $1, 13, 169, 2197, \dots$

- **Worst case.** $1 + 13 + 169 = 183 < 1296$, so no strategy can always finish in 3 guesses: $D \ge 4$. Exhaustive search shows that 4 is not achievable either, so $D = 5$ is the best possible worst case, and both Knuth's algorithm and the helper reach it.
- **Expected case.** Filling the levels greedily gives $C \ge 1\cdot1 + 13\cdot2 + 169\cdot3 + 1113\cdot4 = 4986$, so $E \ge 3.847$.

The real optimum (4.340) is well above this counting bound because responses are far from evenly distributed: even the best opening leaves a class of 256 codes.

---

## 5. Results across configurations

Average and maximum number of guesses over every possible secret. "rep." means repetitions allowed.

| Pegs × colors | Codes | Knuth avg | Helper avg | Knuth max | Helper max |
|---|---:|---:|---:|---:|---:|
| 2×2 rep. | 4 | 2.000 | 2.000 | 3 | 3 |
| 2×3 rep. | 9 | 2.667 | **2.333** | 4 | **3** |
| 2×4 rep. | 16 | 2.813 | 2.813 | 4 | 4 |
| 2×5 rep. | 25 | 3.360 | **3.240** | 5 | **4** |
| 2×6 rep. | 36 | 3.667 | 3.667 | 5 | 5 |
| 3×2 rep. | 8 | 2.625 | **2.250** | 4 | **3** |
| 3×3 rep. | 27 | 2.741 | **2.704** | 4 | 4 |
| 3×4 rep. | 64 | 3.375 | **3.250** | 4 | 4 |
| 3×5 rep. | 125 | 3.704 | **3.608** | 5 | 5 |
| 3×6 rep. | 216 | 4.046 | **3.954** | 5 | 5 |
| 4×2 rep. | 16 | 2.750 | 2.750 | 4 | 4 |
| 4×3 rep. | 81 | 3.173 | **3.074** | 4 | 4 |
| 4×4 rep. | 256 | 3.590 | **3.535** | 4 | 4 |
| 4×5 rep. | 625 | 4.101 | **3.944** | 5 | 5 |
| 4×6 rep. | 1296 | 4.476 | **4.346** | 5 | 5 |
| 3×5 no rep. | 60 | 3.350 | **3.267** | 4 | 4 |
| 3×6 no rep. | 120 | 3.750 | **3.633** | 5 | 5 |
| 4×4 no rep. | 24 | 3.875 | **3.583** | 5 | 5 |
| 4×5 no rep. | 120 | 3.975 | **3.850** | 5 | 5 |
| 4×6 no rep. | 360 | 4.139 | **4.017** | 5 | 5 |

The remaining no-repetition sizes (2×2 to 2×6, 3×3 and 3×4) tie with Knuth. The helper is never worse than Knuth, on average or in the worst case, in any of the 27 configurations. In 4×6 the distribution moves from five guesses to four:

| Guesses needed | 1 | 2 | 3 | 4 | 5 |
|---|---:|---:|---:|---:|---:|
| Knuth | 1 | 6 | 62 | 533 | 694 |
| Helper | 1 | 10 | 75 | 664 | 546 |

---

## 6. Cost

Let $N$ be the number of codes, $t$ the number of guesses made, and $|S|$ the consistent set.

- **Response matrix.** Every pair $(g,s)$ is computed once per configuration in $O(N^2(n+k))$ time and stored in $N^2$ bytes. For 4×6 that is 1.7 MB, and every later step reads the matrix instead of comparing pegs.
- **Filtering.** Computing $S_t$ takes $O(N \cdot t)$ lookups.
- **Max parts.** One call costs $O(N \cdot |S|)$.
- **Exact search.** In the worst case it is exponential in $d$: at most $K$ branches per node and at most $|\mathcal{R}|-1$ classes per branch. Pruning and memoization keep it practical. Building the helper's whole 4×6 tree from scratch (1350 decision nodes) takes 8.4 s in Node.js, and the slowest single decision takes 2.2 s. The game runs these calls in a Web Worker, so the interface never blocks.

---

## 7. Move-quality rating

With *Rate my guesses* on, each guess $g$ played on a consistent set $S$ is compared with the helper's choice $g^{\ast}$, assuming the player follows the helper afterwards:

$$E(g,S) = \frac{1}{|S|}\Big(|S| + \sum_{r \neq (n,0)} C\big(S_r(g), d'\big)\Big), \qquad \ell(g) = E(g,S) - E(g^{\ast},S).$$

$d'$ is the depth budget of the next turn. The loss $\ell$, in expected guesses, is mapped to a grade:

| Grade | Brilliant | Best | Excellent | Good | Inaccuracy | Mistake | Blunder |
|---|---|---|---|---|---|---|---|
| $\ell$ | $< -0.005$ | $\le 0.005$ | $\le 0.06$ | $\le 0.15$ | $\le 0.3$ | $\le 0.5$ | $> 0.5$ |

A guess that rules nothing out ($p = 1$, $\delta = 0$) is always a blunder. "Brilliant" is possible because $C$ is only optimal within $G_K$ (§3.5), so a player can occasionally find a guess the helper did not consider. The thresholds were calibrated on 4×6 openings:

| Opening | Grade |
|---|---|
| 1123 | best |
| 1122, Knuth's opening ($\ell = 0.055$) | excellent |
| 1112 ($\ell = 0.16$) | inaccuracy |
| 1111 ($\ell = 0.55$) | blunder |

The game accuracy is the mean of $100\,e^{-2\ell}$ over the guesses played.

When a class is too large for the exact search ($|S_r| > 300$, which in practice only happens on the first turn), its cost is estimated by log-interpolating between a single code (1 guess) and the full space (the opening's measured average $E_0$):

$$\hat C(m) = m\left(1 + (E_0 - 1)\,\frac{\ln m}{\ln N}\right).$$

Ratings that rely on this estimate are flagged in the interface.

---

## 8. Limitations

- **Not globally optimal.** This is a constrained expected-cost optimizer, not an optimal solver. The search is exact only within the top-$K$ guesses at each node. Exploring every guess at the root (instead of the top 60) was tested and made the overall average slightly *worse* (4.3465), because a better estimate at one node does not translate into better play deeper in the tree. Closing the last 6 guesses of the gap would need a full optimal tree, computed offline and shipped as a lookup table.
- **Opening worst case.** The worst-case guarantee from the first turn on is empirical (§3.4), not proven.
- **Size limit.** The helper is limited to 4×6, which is $N^2 \approx 1.7$ MB of responses. 5×8 would need $N^2 \approx 1.1$ GB and a different design.

---

## References

- D. E. Knuth, "The computer as master mind", *Journal of Recreational Mathematics* 9(1), 1976–77.
- K. Koyama and T. W. Lai, "An optimal Mastermind strategy", *Journal of Recreational Mathematics* 25(4), 1993.
- B. Kooi, "Yet another Mastermind strategy", *ICGA Journal* 28(1), 2005.
- S. Arklint, *mastermind*, a Python study of Knuth's algorithm in generalized Mastermind. This project started from her implementation and results table.
