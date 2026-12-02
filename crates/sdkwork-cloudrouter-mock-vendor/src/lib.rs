//! Vendor-aligned mock responses for the Cloud Router open-api surface.
//!
//! The crate is deliberately domain-free: it knows an HTTP method, a path, a
//! query string, and an optional JSON body, and answers with the payload the
//! matching vendor would have returned. It has no dependency on the router
//! service, the database, or the gateway, so the same engine can serve the
//! live invocation dispatcher, the asynchronous task poller, and unit tests.
//!
//! # Layout
//!
//! * [`catalog`] — the generated catalog built from the authored open-api
//!   contract. One entry per published operation, including a schema-derived
//!   sample body and the marker conventions the runtime substitutes.
//! * [`matcher`] — path-template matching (`/v1/videos/{video_id}`) with
//!   embedded parameter segments (`/models/{model}:generateContent`).
//! * [`engine`] — `MockVendorEngine`, which finds the operation, materialises
//!   the sample body (deterministic ids, request echoes, usage injection), and
//!   renders streaming frames when the caller asked for a stream.
//! * [`request`] / [`response`] — the transport-neutral request/response types.
//!
//! # Guarantees
//!
//! * Every operation published by `apis/open-api/cloudrouter/cloudrouter-open-api.openapi.json`
//!   has a catalog entry. `cargo test -p sdkwork-cloudrouter-mock-vendor`
//!   reads the authored contract and fails if the catalog drifts.
//! * Identical requests produce identical bodies, ids included, so callers can
//!   assert on mock traffic.
//! * A path the catalog does not publish answers `404` with
//!   `x-mock-vendor: unmatched`, never a silent empty `200`.

mod catalog;
mod engine;
mod matcher;
mod request;
mod response;
mod semantics;
mod sse;

pub use catalog::{MockCatalog, MockOperation};
pub use engine::{MockVendorEngine, MockVendorOptions};
pub use matcher::PathTemplate;
pub use request::MockRequest;
pub use response::{MockResponse, MockStreamBody};
