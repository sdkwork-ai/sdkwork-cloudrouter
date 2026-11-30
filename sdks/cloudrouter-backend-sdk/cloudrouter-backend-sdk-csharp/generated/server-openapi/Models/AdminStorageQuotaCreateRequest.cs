using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class AdminStorageQuotaCreateRequest
    {
        public string? Enforcement { get; set; }
        public string QuotaLimitBytes { get; set; }
        public string ScopeId { get; set; }
        public string ScopeType { get; set; }
        public string? SingleFileLimitBytes { get; set; }
    }
}
