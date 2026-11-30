using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class AdminStorageUsage
    {
        public string FileCount { get; set; }
        public string Id { get; set; }
        public string ReservedBytes { get; set; }
        public string Scope { get; set; }
        public string ScopeId { get; set; }
        public string ScopeType { get; set; }
        public string SnapshotAt { get; set; }
        public string UsedBytes { get; set; }
    }
}
