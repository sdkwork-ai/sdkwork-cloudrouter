using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class AdminRecordLogItem
    {
        public UsageAttributionView Attribution { get; set; }
        public string BaseInputPrice { get; set; }
        public string BaseOutputPrice { get; set; }
        public string CacheReadPrice { get; set; }
        public string CacheReadTokens { get; set; }
        public string Cost { get; set; }
        public string Currency { get; set; }
        public string ErrorCode { get; set; }
        public string ErrorMessage { get; set; }
        public string ErrorType { get; set; }
        public string GatewayRequestId { get; set; }
        public string Group { get; set; }
        public string HttpMethod { get; set; }
        public int HttpStatus { get; set; }
        public string Id { get; set; }
        public string InputTokens { get; set; }
        public string Ip { get; set; }
        public bool IsStream { get; set; }
        public string? MembershipSeatAssignmentId { get; set; }
        public string? MembershipSeatNo { get; set; }
        public string? MembershipSubscriptionId { get; set; }
        public string? MembershipSubscriptionStatus { get; set; }
        public string Model { get; set; }
        public string Multiplier { get; set; }
        public string? OriginalCurrencyAmount { get; set; }
        public string? OriginalCurrencyCode { get; set; }
        public string OutputTokens { get; set; }
        public string Path { get; set; }
        public string Points { get; set; }
        public string PointsPerUnit { get; set; }
        public string ProviderNativeModel { get; set; }
        public string ReasoningEffort { get; set; }
        public string RegionCode { get; set; }
        public string RequestedModelCatalogKey { get; set; }
        public string Status { get; set; }
        public string Time { get; set; }
        public string TokenName { get; set; }
        public string TotalTime { get; set; }
        public string Ttft { get; set; }
        public string Type { get; set; }
        public string UnitSize { get; set; }
        public string User { get; set; }
        public string UserAgent { get; set; }
    }
}
