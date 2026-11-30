use serde::{Deserialize, Serialize};

/// Admin storage garbage collection job schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct AdminStorageGarbageCollectionJob {
    /// Candidate count field on admin storage garbage collection job.
    #[serde(rename = "candidateCount")]
    pub candidate_count: String,

    /// Completed at field on admin storage garbage collection job.
    #[serde(rename = "completedAt")]
    pub completed_at: String,

    /// Created at field on admin storage garbage collection job.
    #[serde(rename = "createdAt")]
    pub created_at: String,

    /// Dry run field on admin storage garbage collection job.
    #[serde(rename = "dryRun")]
    pub dry_run: bool,

    /// Id field on admin storage garbage collection job.
    pub id: String,

    /// Job id field on admin storage garbage collection job.
    #[serde(rename = "jobId")]
    pub job_id: String,

    /// Job type field on admin storage garbage collection job.
    #[serde(rename = "jobType")]
    pub job_type: String,

    /// Retention field on admin storage garbage collection job.
    pub retention: String,

    /// Status field on admin storage garbage collection job.
    pub status: String,

    /// Target field on admin storage garbage collection job.
    pub target: String,
}
