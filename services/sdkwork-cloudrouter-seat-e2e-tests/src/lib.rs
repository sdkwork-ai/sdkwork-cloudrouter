//! Live cross-service seat E2E test crate.
//!
//! The only test in this crate (`tests/seat_cross_service_live_e2e.rs`) runs one
//! payment/activation → team seat → CloudRouter gate → billed usage → seat
//! shrink/refund chain against a single disposable PostgreSQL schema. It lives
//! in its own crate so the test can depend on the order, payment, membership,
//! account and edge-runtime adapters without adding test-only dependencies to
//! the router service.
