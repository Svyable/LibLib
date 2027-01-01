import GaussianModel.Foundations.RiemannHypothesisAndCodes

-- Run in constantterm/gln at 2e2c0bfdd88ec0fd0bc137d3b503558aeb2d7474.
theorem verifiedInterfaceRH : _root_.RiemannHypothesis :=
  GaussianFoundations.Main.riemann

theorem verifiedInterfaceZeros (s : ℂ) (hz : riemannZeta s = 0)
    (ht : ¬∃ n : ℕ, s = -2 * (n + 1)) (h1 : s ≠ 1) :
    s.re = 1 / 2 :=
  verifiedInterfaceRH s hz ht h1

#print axioms verifiedInterfaceRH
#print axioms verifiedInterfaceZeros
