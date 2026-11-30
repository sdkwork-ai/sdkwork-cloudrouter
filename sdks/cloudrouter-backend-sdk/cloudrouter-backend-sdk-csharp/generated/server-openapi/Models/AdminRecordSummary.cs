using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class AdminRecordSummary
    {
        public string CacheReadTokens { get; set; }
        public List<Dictionary<string, object>> Costs { get; set; }
        public string? EnterpriseOrderId { get; set; }
        public string? FirstRequestAt { get; set; }
        public string InputTokens { get; set; }
        public string? LastRequestAt { get; set; }
        public string OutputTokens { get; set; }
        public string Points { get; set; }
        public string RequestCount { get; set; }
        public string ResolvedSeatRequestCount { get; set; }
        public string SeatId { get; set; }
        public string TotalTokens { get; set; }
        public string UnresolvedSeatRequestCount { get; set; }
    }
}
