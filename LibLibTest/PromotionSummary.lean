-- SPDX-License-Identifier: 0BSD
import LibLib.PromotionSummary
import LibLibTest.ConsumerLock

namespace LibLibTest.ConsumerLock
open LibLib LibLib.Ledger LibLibTest.Irrigation

/-- Synthetic controls. Both logs answer no for every edge without receipts.
Only one can promote the pump edge when the same bundle arrives. -/
theorem delayed_receipt_separates :
    (∀ e, HasPromotion [] [] [mock .compiledBody] e ↔ HasPromotion [] [] [sourceChecked] e) ∧
    hasPromotion evidence [directUse] [mock .compiledBody] directUse.edge = true ∧
    hasPromotion evidence [directUse] [sourceChecked] directUse.edge = false := by
  refine ⟨?_, synthetic_direct_body_promotes, by decide⟩
  intro e
  simp [HasPromotion, HasCrossRepositoryReuseBundle, mem_distinctReuseEdges]

/-- Duplicate observations, direct type versus body and extra source claims
lose no promotion information when reduced to the same singleton. -/
theorem redundant_observations :
    ∀ more xs rs e,
      HasPromotion xs rs ([mock .compiledType, sourceChecked, mock .compiledBody] ++ more) e ↔
      HasPromotion xs rs ([mock .compiledBody] ++ more) e := by
  apply (future_promotion_equiv_iff _ _).mpr
  have he : promotionKeys [mock .compiledType, sourceChecked, mock .compiledBody] =
      promotionKeys [mock .compiledBody] := by decide
  exact fun e => by rw [he]

end LibLibTest.ConsumerLock
