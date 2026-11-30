using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class AdminStorageQuotaPolicy
    {
        public string CreatedAt { get; set; }
        public string Enforcement { get; set; }
        public string Id { get; set; }
        public string QuotaLimitBytes { get; set; }
        public string ScopeId { get; set; }
        public string ScopeType { get; set; }
        public string SingleFileLimitBytes { get; set; }
        public string Status { get; set; }
        public string UpdatedAt { get; set; }
        public string UsedBytes { get; set; }
    }
}
