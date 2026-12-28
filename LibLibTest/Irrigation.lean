-- SPDX-License-Identifier: 0BSD
import LibLib.Registry

/-!
A source-indexed downstream use in the opt-in Lightcone irrigation experiment.
The pinned CHECKS.md reports local checks. These are claims, not new replays of
the external projects or evidence of independent authorship. Both declarations
were checked in the bridge environment. Digests are SHA-256 of its exact
lake-manifest.json and each UTF-8 source header from "theorem" through the
statement (excluding the space before ":= by"), not elaborated Lean types.
-/
namespace LibLibTest.Irrigation

open LibLib LibLib.Ledger

def lockDigest := "sha256:8ec096ff7f46b897c9639df510f5bfe1a76f052e29b82b0f3e6ca6dd366d39c2"

def pump : ArtifactId :=
  ⟨⟨"github.com", "Svyable", "lightcone"⟩, "f9f605b028d054741199c175f4b12bf8f7225263",
    "IrrigationPumpBridge", "Lightcone.IrrigationPumpBridge.free_tank_iff",
    "leanprover/lean4:v4.36.0", lockDigest, "sha256:bb05d92edd1039cce7d3fbb61a3f025a9d65ab52ab38ce94688dd8ef24594b3a"⟩

def storage : ArtifactId :=
  ⟨⟨"github.com", "Svyable", "EnergyLib"⟩, "7d317968162754851bcf97e0fe983de24638e4c4",
    "EnergyLib.Storage.PrefixCapacity", "EnergyLib.Storage.free_initial_iff",
    "leanprover/lean4:v4.36.0", lockDigest, "sha256:6859a0f02ec0357c1fa743f5b71cc5251c8d15c330af9129a62e5a3f8339a442"⟩

def root := "https://github.com/Svyable/lightcone/blob/" ++ pump.revision ++
  "/experiments/irrigation-pump-bridge/"

def claim (a : ArtifactId) (k : EvidenceKind) : Evidence :=
  ⟨a, k, "Svyable/lightcone", root ++ "CHECKS.md"⟩

def localChecks (a : ArtifactId) : List Evidence :=
  [claim a .build, claim a .standardAxiomAudit, claim a .kernelReplay]

def directUse : ReuseReceipt :=
  ⟨⟨pump, storage⟩, "Svyable/lightcone", root ++ "IrrigationPumpBridge.lean"⟩

theorem irrigation_bundle :
    HasCrossRepositoryReuseBundle (merge (localChecks pump) (localChecks storage))
      [directUse, directUse] directUse.edge := by
  refine ⟨by decide, by decide, ?_, ?_⟩
  · exact (hasRequiredEvidence_iff _ _).mp (by decide)
  · exact (hasRequiredEvidence_iff _ _).mp (by decide)

theorem counted_once :
    (distinctReuseEdges [directUse, directUse]).length = 1 := by decide

theorem missing_storage_replay :
    ¬ HasCrossRepositoryReuseBundle
      (merge (localChecks pump) [claim storage .build, claim storage .standardAxiomAudit])
      [directUse] directUse.edge := by
  intro h
  have bad := (hasRequiredEvidence_iff _ _).mpr h.2.2.2
  exact (by decide : hasRequiredEvidence
    (merge (localChecks pump) [claim storage .build, claim storage .standardAxiomAudit])
    directUse.edge.callee ≠ true) bad

end LibLibTest.Irrigation
