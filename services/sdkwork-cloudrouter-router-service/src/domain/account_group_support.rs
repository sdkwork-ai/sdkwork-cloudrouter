//! What an account group declares it serves: a set of vendors and, per vendor,
//! a set of models.
//!
//! This is a **supply declaration**, not access control:
//!
//! * it answers "which groups may serve this request" so routing can narrow the
//!   candidate pool before touching account routes (see [`Self::supports`]);
//! * it never rejects a request by itself. A group that does not declare a
//!   model is *skipped* silently, because "this pool does not stock that model"
//!   is a different answer from "this pool forbids that model";
//! * rejection stays with `ai_model_access_policy` (`deny`/`allow`), which the
//!   route selector applies as a hard `ModelForbidden` after a group is chosen.
//!
//! Keeping the two layers apart matters for operators: a misconfigured support
//! list must never look like a ban, and a ban must never be silently routed
//! around by an empty declaration.
//!
//! An empty scope (`vendors` and `models` both empty) means "not constrained":
//! routing then falls back to every group in the subject's scope, which is the
//! behaviour a deployment that never configured support ranges relies on.

use serde::{Deserialize, Serialize};

/// One vendor's supported model list.
///
/// `models` empty means *every* model of `vendor_code`, which is what the admin
/// console writes when an operator selects a vendor and clears its model list.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SupportedModelEntry {
    pub vendor_code: String,
    #[serde(default)]
    pub models: Vec<String>,
}

impl SupportedModelEntry {
    pub fn new(vendor_code: impl Into<String>, models: Vec<String>) -> Self {
        Self {
            vendor_code: normalize_vendor(&vendor_code.into()),
            models: models
                .into_iter()
                .map(|model| model.trim().to_owned())
                .filter(|model| !model.is_empty())
                .collect(),
        }
    }

    /// True when this entry declares `vendor_code` with no model restriction, so
    /// it covers every model the vendor publishes.
    pub fn covers_whole_vendor(&self) -> bool {
        self.models.is_empty()
    }

    /// True when `model` is one of the models this entry lists. A whole-vendor
    /// entry never matches here; callers use [`Self::covers_whole_vendor`] for
    /// that so the two cases stay distinguishable.
    ///
    /// Comparison also matches on the bare segment: operators (and the
    /// catalog-preview candidates) variously write `gpt-4o` and the qualified
    /// `openai/gpt-4o`, and both spellings name the same model **within this
    /// vendor's entry** — the caller has already selected the entry by vendor,
    /// so basename equivalence cannot leak across vendors.
    pub fn lists_model(&self, model: &str) -> bool {
        let model = model.trim();
        if model.is_empty() {
            return false;
        }
        let bare = model_basename(model);
        self.models.iter().any(|listed| {
            listed.eq_ignore_ascii_case(model)
                || model_basename(listed).eq_ignore_ascii_case(bare)
        })
    }
}

/// The support scope an account group declares.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AccountGroupSupportScope {
    /// Vendor codes the group serves, normalized to lowercase and deduplicated.
    pub vendors: Vec<String>,
    /// Per-vendor model lists. Entries whose vendor is absent from `vendors` are
    /// still honoured: the admin console keeps them in sync, but a partially
    /// configured row must not silently disable a vendor the operator listed.
    pub models: Vec<SupportedModelEntry>,
}

impl AccountGroupSupportScope {
    /// An unconstrained scope: the group declares nothing and serves everything.
    pub fn unconstrained() -> Self {
        Self::default()
    }

    /// Builds a scope from raw storage values, normalizing vendor case and
    /// dropping blank entries. Malformed input degrades to "unconstrained" in
    /// callers instead of failing a catalog load.
    pub fn new(vendors: &[&str], models: Vec<SupportedModelEntry>) -> Self {
        let mut normalized_vendors: Vec<String> = Vec::new();
        for vendor in vendors {
            let vendor = normalize_vendor(vendor);
            if vendor.is_empty() || normalized_vendors.contains(&vendor) {
                continue;
            }
            normalized_vendors.push(vendor);
        }
        let mut normalized_models: Vec<SupportedModelEntry> = Vec::new();
        for entry in models {
            let entry = SupportedModelEntry::new(entry.vendor_code, entry.models);
            if entry.vendor_code.is_empty() {
                continue;
            }
            match normalized_models
                .iter_mut()
                .find(|existing| existing.vendor_code == entry.vendor_code)
            {
                Some(existing) => {
                    // A whole-vendor declaration covers every model, so
                    // merging it with a narrower duplicate keeps the whole
                    // vendor (the same rule the admin store's canonicalizer
                    // applies before writing `supported_models`).
                    if existing.covers_whole_vendor() {
                        continue;
                    }
                    if entry.covers_whole_vendor() {
                        existing.models.clear();
                        continue;
                    }
                    for model in entry.models {
                        if !existing.lists_model(&model) {
                            existing.models.push(model);
                        }
                    }
                }
                None => normalized_models.push(entry),
            }
        }
        Self {
            vendors: normalized_vendors,
            models: normalized_models,
        }
    }

    /// True when the group declares nothing, so every model is eligible.
    pub fn is_unconstrained(&self) -> bool {
        self.vendors.is_empty() && self.models.is_empty()
    }

    /// True when the group explicitly lists `vendor_code`.
    pub fn declares_vendor(&self, vendor_code: &str) -> bool {
        let vendor_code = normalize_vendor(vendor_code);
        !vendor_code.is_empty()
            && (self.vendors.contains(&vendor_code)
                || self
                    .models
                    .iter()
                    .any(|entry| entry.vendor_code.eq_ignore_ascii_case(&vendor_code)))
    }

    /// Decides whether the group serves `(vendor_code, model)`.
    ///
    /// Returns `None` when the scope declares nothing — the caller must treat
    /// that as "not constrained" rather than "not supported", so an unconfigured
    /// group keeps its pre-existing behaviour.
    ///
    /// Otherwise:
    ///
    /// * a model entry that lists this vendor decides on its own: it is `true`
    ///   when the model is listed, or when the entry covers the whole vendor;
    /// * a vendor listed without any model entry serves every model of it;
    /// * anything else is `false`.
    pub fn supports(&self, vendor_code: &str, model: &str) -> Option<bool> {
        if self.is_unconstrained() {
            return None;
        }
        let vendor_code = normalize_vendor(vendor_code);
        if vendor_code.is_empty() {
            // A request without a resolvable vendor can only be judged by the
            // vendor list itself; anonymous vendor means "not declared".
            return Some(false);
        }
        if let Some(entry) = self
            .models
            .iter()
            .find(|entry| entry.vendor_code.eq_ignore_ascii_case(&vendor_code))
        {
            return Some(entry.covers_whole_vendor() || entry.lists_model(model));
        }
        Some(self.vendors.contains(&vendor_code))
    }

    /// Convenience wrapper for callers that already resolved the constraint
    /// question: an unconstrained scope never excludes anything.
    pub fn allows(&self, vendor_code: &str, model: &str) -> bool {
        self.supports(vendor_code, model).unwrap_or(true)
    }
}

/// Vendor codes are stored and compared lowercase so `OpenAI`, `openai`, and
/// ` openai ` cannot produce three different scopes.
fn normalize_vendor(value: &str) -> String {
    value.trim().to_ascii_lowercase()
}

/// Last `/`-separated segment of a model spelling (`openai/gpt-4o` → `gpt-4o`).
fn model_basename(value: &str) -> &str {
    value.trim().rsplit('/').next().unwrap_or(value.trim())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn entry(vendor: &str, models: &[&str]) -> SupportedModelEntry {
        SupportedModelEntry::new(
            vendor,
            models.iter().map(|model| (*model).to_owned()).collect(),
        )
    }

    #[test]
    fn empty_scope_is_unconstrained() {
        let scope = AccountGroupSupportScope::unconstrained();
        assert!(scope.is_unconstrained());
        assert_eq!(None, scope.supports("openai", "gpt-4o"));
        // Unconstrained never excludes, which is what keeps an unconfigured
        // group on its previous routing behaviour.
        assert!(scope.allows("openai", "gpt-4o"));
        assert!(scope.allows("anything", "whatever"));
    }

    #[test]
    fn vendor_without_model_entry_covers_every_model_of_the_vendor() {
        let scope = AccountGroupSupportScope::new(&["openai"], Vec::new());
        assert!(!scope.is_unconstrained());
        assert_eq!(Some(true), scope.supports("openai", "gpt-4o"));
        assert_eq!(Some(true), scope.supports("OPENAI", "gpt-4.1-mini"));
        assert_eq!(Some(false), scope.supports("anthropic", "claude-3"));
    }

    #[test]
    fn model_entry_restricts_to_the_listed_models() {
        let scope = AccountGroupSupportScope::new(&[], vec![entry("openai", &["gpt-4o"])]);
        assert_eq!(Some(true), scope.supports("openai", "gpt-4o"));
        assert_eq!(Some(true), scope.supports("OpenAI", "GPT-4O"));
        assert_eq!(Some(false), scope.supports("openai", "gpt-4o-mini"));
        assert_eq!(Some(false), scope.supports("anthropic", "claude-3"));
    }

    #[test]
    fn empty_model_list_covers_the_whole_vendor() {
        let scope = AccountGroupSupportScope::new(&[], vec![entry("openai", &[])]);
        assert_eq!(Some(true), scope.supports("openai", "any-model-at-all"));
        assert_eq!(Some(false), scope.supports("anthropic", "claude-3"));
    }

    #[test]
    fn model_entry_wins_over_a_vendor_only_listing() {
        // The operator listed the vendor AND narrowed it to one model; the
        // narrow declaration is the one that describes the pool.
        let scope = AccountGroupSupportScope::new(&["openai"], vec![entry("openai", &["gpt-4o"])]);
        assert_eq!(Some(true), scope.supports("openai", "gpt-4o"));
        assert_eq!(Some(false), scope.supports("openai", "gpt-4o-mini"));
    }

    #[test]
    fn declarations_are_normalized_and_deduplicated() {
        let scope = AccountGroupSupportScope::new(
            &[" OpenAI ", "openai", "Anthropic"],
            vec![entry("openai", &["gpt-4o", "GPT-4O", " "])],
        );
        assert_eq!(vec!["openai", "anthropic"], scope.vendors);
        assert_eq!(1, scope.models.len());
        assert_eq!(vec!["gpt-4o", "GPT-4O"], scope.models[0].models);
    }

    #[test]
    fn repeated_model_entries_merge_instead_of_shadowing() {
        // Two rows for the same vendor must not make the second one invisible.
        let scope = AccountGroupSupportScope::new(
            &[],
            vec![entry("openai", &["gpt-4o"]), entry("openai", &["o3"])],
        );
        assert_eq!(1, scope.models.len());
        assert_eq!(Some(true), scope.supports("openai", "gpt-4o"));
        assert_eq!(Some(true), scope.supports("openai", "o3"));
    }

    #[test]
    fn whole_vendor_entry_wins_when_duplicate_vendor_entries_merge() {
        let scope = AccountGroupSupportScope::new(
            &[],
            vec![
                entry("openai", &["gpt-4o"]),
                entry("OpenAI", &[]),
                entry("openai", &["o3"]),
            ],
        );
        assert_eq!(1, scope.models.len());
        assert!(scope.models[0].models.is_empty());
        assert_eq!(Some(true), scope.supports("openai", "gpt-4o-mini"));
    }

    #[test]
    fn blank_vendor_never_matches() {
        let scope = AccountGroupSupportScope::new(&["", "  "], vec![entry("openai", &["gpt-4o"])]);
        assert_eq!(Some(false), scope.supports("", "gpt-4o"));
        assert_eq!(Some(false), scope.supports("   ", "gpt-4o"));
    }

    #[test]
    fn qualified_and_bare_spellings_match_within_a_vendor_entry() {
        // Operators write the qualified catalog key, requests arrive with the
        // bare id (and vice versa); within the entry's vendor both spellings
        // name the same model, so the declaration must match either way.
        let qualified = AccountGroupSupportScope::new(
            &[],
            vec![entry("openai", &["openai/gpt-4o"])],
        );
        assert_eq!(Some(true), qualified.supports("openai", "gpt-4o"));
        assert_eq!(Some(true), qualified.supports("openai", "openai/gpt-4o"));
        assert_eq!(Some(false), qualified.supports("openai", "gpt-4o-mini"));

        let bare = AccountGroupSupportScope::new(&[], vec![entry("openai", &["gpt-4o"])]);
        assert_eq!(Some(true), bare.supports("openai", "openai/gpt-4o"));
        // Basename equivalence stays inside the entry's vendor: the same bare
        // model under another vendor is still not declared.
        assert_eq!(Some(false), bare.supports("anthropic", "gpt-4o"));
    }

    #[test]
    fn declares_vendor_sees_both_lists() {
        let scope = AccountGroupSupportScope::new(&["openai"], vec![entry("anthropic", &[])]);
        assert!(scope.declares_vendor("openai"));
        assert!(scope.declares_vendor("ANTHROPIC"));
        assert!(!scope.declares_vendor("google"));
    }
}
