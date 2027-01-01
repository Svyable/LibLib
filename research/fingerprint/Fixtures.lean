/-
Copyright (c) 2027 Sven Hardy Benson.
SPDX-License-Identifier: 0BSD
-/
import Fingerprint

open Lean LibLib.Fingerprint
namespace FingerprintFixtures

universe u v

theorem alphaA {α : Sort u} (x : α) : x = x := rfl
theorem alphaB {β : Sort v} (renamed : β) : renamed = renamed := rfl

-- Same elaborated statement; explicit use of another theorem is distinct proof code.
theorem proofAlias {α : Sort u} (x : α) : x = x := alphaA x

-- Binder display labels disappear; binder kinds remain part of the interface.
theorem explicitBinder (α : Sort u) (x : α) : x = x := rfl

theorem natIdentity (n : Nat) : n = n := rfl
theorem intCastIdentity (n : Nat) : Int.ofNat n = Int.ofNat n := rfl

theorem localLet (n : Nat) : (let a := n; a) = n := rfl
theorem renamedLet (renamed : Nat) : (let b := renamed; b) = renamed := rfl

-- Universe levels, literals, and references must survive serialization.
theorem integerZero : (0 : Int) = 0 := rfl
theorem integerOne : (1 : Int) = 1 := rfl
theorem naturalZero : (0 : Nat) = 0 := rfl

end FingerprintFixtures

#liblib_fingerprint FingerprintFixtures.alphaA
#liblib_fingerprint FingerprintFixtures.alphaB
#liblib_fingerprint FingerprintFixtures.proofAlias
#liblib_fingerprint FingerprintFixtures.explicitBinder
#liblib_fingerprint FingerprintFixtures.natIdentity
#liblib_fingerprint FingerprintFixtures.intCastIdentity
#liblib_fingerprint FingerprintFixtures.localLet
#liblib_fingerprint FingerprintFixtures.renamedLet
#liblib_fingerprint FingerprintFixtures.integerZero
#liblib_fingerprint FingerprintFixtures.integerOne
#liblib_fingerprint FingerprintFixtures.naturalZero

private def refused {α : Type} : Except String α → Bool
  | .error _ => true
  | .ok _ => false

#guard refused (exprEncoding [] 0 (.bvar 0))
#guard refused (levelEncoding [] (.param `undeclared))
#guard !(refused (exprEncoding [] 1 (.bvar 0)))
