/-
Copyright (c) 2027 Sven Hardy Benson.
SPDX-License-Identifier: 0BSD
-/
import Lean

/-! Prototype for canonical expression serialization of **trusted, already
elaborated** named theorem declarations. No source loading or automated
repository scanning. Binder display names and metadata are erased; all
constant/projection identities, binder kinds, universe structure, casts
and literal values are retained. This is structural identity, not
definitional equality or mathematical novelty. -/

open Lean

namespace LibLib.Fingerprint

private def tagged (tag : String) (xs : Array Json := #[]) : Json :=
  .arr (#[.str tag] ++ xs)

def nameEncoding : Name → Json
  | .anonymous => tagged "anon"
  | .str p s => tagged "str" #[nameEncoding p, .str s]
  | .num p n => tagged "num" #[nameEncoding p, toJson n]

def binderEncoding : BinderInfo → Json
  | .default => .str "default"
  | .implicit => .str "implicit"
  | .strictImplicit => .str "strictImplicit"
  | .instImplicit => .str "instImplicit"

private def paramIndex (n : Name) : List Name → Option Nat
  | [] => none
  | p :: ps => if n == p then some 0 else (paramIndex n ps).map Nat.succ

def levelEncoding (params : List Name) : Level → Except String Json
  | .zero => .ok (tagged "zero")
  | .succ u => do pure (tagged "succ" #[← levelEncoding params u])
  | .max u v => do pure (tagged "max" #[← levelEncoding params u, ← levelEncoding params v])
  | .imax u v => do pure (tagged "imax" #[← levelEncoding params u, ← levelEncoding params v])
  | .param n =>
    match paramIndex n params with
    | some i => .ok (tagged "param" #[toJson i])
    | none => .error "undeclared universe parameter"
  | .mvar _ => .error "unresolved universe metavariable"

private def exprEncodingFuel (params : List Name) : Nat → Nat → Expr → Except String Json
  | 0, _, _ => .error "expression depth cap exceeded"
  | fuel + 1, depth, e => match e with
    | .bvar i => if i < depth then .ok (tagged "bvar" #[toJson i]) else .error "loose bound variable"
    | .fvar _ => .error "free variable"
    | .mvar _ => .error "unresolved expression metavariable"
    | .sort u => do pure (tagged "sort" #[← levelEncoding params u])
    | .const n us => do
      let enc ← us.mapM (levelEncoding params)
      pure (tagged "const" #[nameEncoding n, .arr enc.toArray])
    | .app f a => do
      pure (tagged "app" #[← exprEncodingFuel params fuel depth f, ← exprEncodingFuel params fuel depth a])
    | .lam _ t b bi => do
      pure (tagged "lam" #[binderEncoding bi, ← exprEncodingFuel params fuel depth t,
        ← exprEncodingFuel params fuel (depth + 1) b])
    | .forallE _ t b bi => do
      pure (tagged "forall" #[binderEncoding bi, ← exprEncodingFuel params fuel depth t,
        ← exprEncodingFuel params fuel (depth + 1) b])
    | .letE _ t v b _ => do
      pure (tagged "let" #[← exprEncodingFuel params fuel depth t, ← exprEncodingFuel params fuel depth v,
        ← exprEncodingFuel params fuel (depth + 1) b])
    | .lit (.natVal n) => .ok (tagged "nat" #[toJson n])
    | .lit (.strVal s) => .ok (tagged "string" #[.str s])
    | .mdata _ e => exprEncodingFuel params fuel depth e
    | .proj n i e => do
      pure (tagged "proj" #[nameEncoding n, toJson i, ← exprEncodingFuel params fuel depth e])

/-- A bounded expression encoder. A larger expression is unavailable, not a partial fingerprint. -/
def exprEncoding (params : List Name) (depth : Nat) (e : Expr) : Except String Json :=
  exprEncodingFuel params 4096 depth e

/-- Type and proof preimages are separate arrays. The theorem's own name is
not a member of either preimage. Every referenced constant name still is. -/
def theoremEncoding (t : TheoremVal) : Except String (Json × Json) := do
  let ty ← exprEncoding t.levelParams 0 t.type
  let pr ← exprEncoding t.levelParams 0 t.value
  let arity := toJson t.levelParams.length
  pure (tagged "lean-elaborated-expr-sha256-v1" #[.str "type", arity, ty],
    tagged "lean-elaborated-expr-sha256-v1" #[.str "proof", arity, pr])

open Elab Command in
/-- Inspect an explicitly named theorem in the current trusted environment.
Prints canonical preimages; the checker hashes locally and emits only the
digests. Do not run this on unrestricted or untrusted source. -/
elab "#liblib_fingerprint " n:ident : command => do
  let some (.thmInfo t) := (← getEnv).find? n.getId
    | throwError "expected exact theorem name, not definition or axiom: {n.getId}"
  match theoremEncoding t with
  | .error e => throwError "canonical encoding refused: {e}"
  | .ok (ty,pr) =>
    let row := Json.arr #[Json.str n.getId.toString,ty,pr]
    liftIO <| IO.println ("LIBLIB_FINGERPRINT " ++ row.compress)

end LibLib.Fingerprint
