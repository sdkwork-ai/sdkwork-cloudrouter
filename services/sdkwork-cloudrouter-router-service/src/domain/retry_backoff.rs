//! Retry backoff with jitter for provider dispatch.
//!
//! The configured `backoff_ms` is a *base*: the effective delay grows
//! exponentially per attempt (`base * 2^attempt`, capped at `32 * base`) and
//! is then equal-jittered into `[cap/2, cap]`. Equal jitter keeps at least
//! half the configured pause (so a misconfigured tiny base cannot collapse
//! the delay to zero) while decorrelating synchronized retries across
//! clients and fleet replicas — a fixed sleep made every gateway retry in
//! lockstep after a provider-wide 429, re-tripping the same limit.

/// Exponential, equal-jittered backoff in milliseconds for a 0-based retry
/// attempt index. `base_ms == 0` stays 0. The pseudo-random component is
/// derived from the wall clock (jitter only — no security use).
#[must_use]
pub fn jittered_backoff_ms(base_ms: u64, attempt: u32) -> u64 {
    if base_ms == 0 {
        return 0;
    }
    let cap = base_ms
        .saturating_mul(1u64 << attempt.min(5))
        .min(base_ms.saturating_mul(32));
    let half = cap / 2;
    let nanos = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map_or(0, |duration| duration.as_nanos() as u64);
    // xorshift64* — decorrelation only, not cryptography.
    let mut state = nanos ^ (attempt as u64).wrapping_mul(0x9E37_79B9_7F4A_7C15);
    state ^= state >> 12;
    state ^= state << 25;
    state ^= state >> 27;
    let random = state.wrapping_mul(0x2545_F491_4F6C_DD1D);
    half + random % (half + 1)
}

#[cfg(test)]
mod tests {
    use super::jittered_backoff_ms;

    #[test]
    fn backoff_grows_exponentially_and_stays_in_the_equal_jitter_band() {
        for attempt in 0..6 {
            let cap = 100u64 * (1u64 << attempt.min(5));
            for _ in 0..32 {
                let value = jittered_backoff_ms(100, attempt);
                assert!(
                    (cap / 2..=cap).contains(&value),
                    "attempt {attempt}: {value} outside [{}, {cap}]",
                    cap / 2
                );
            }
        }
        // Cap: attempts beyond the window never exceed 32x the base.
        for _ in 0..32 {
            assert!(jittered_backoff_ms(100, 30) <= 3200);
        }
        assert_eq!(0, jittered_backoff_ms(0, 3));
    }
}
