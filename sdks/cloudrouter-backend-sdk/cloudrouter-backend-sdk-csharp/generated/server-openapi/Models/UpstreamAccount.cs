using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class UpstreamAccount
    {
        public string AccountCode { get; set; }
        public string AccountName { get; set; }
        public string AccountType { get; set; }
        public string AuthMethodCode { get; set; }
        public string ContractCostMultiplier { get; set; }
        public string DefaultBaseUrl { get; set; }
        public int Environment { get; set; }
        public string ExternalAccountId { get; set; }
        public List<string> GroupIds { get; set; }
        public int HealthStatus { get; set; }
        public string Id { get; set; }
        public bool MockEnabled { get; set; }
        public string PreferredEndpointId { get; set; }
        public List<LlmProtocolConfig> Protocols { get; set; }
        public string QuotaLimit { get; set; }
        public string QuotaUsed { get; set; }
        public string RegionCode { get; set; }
        public string RpmLimit { get; set; }
        public int Status { get; set; }
        public string SupplierCode { get; set; }
        public string SupplierId { get; set; }
        public int TimeoutMs { get; set; }
        public string UpdatedAt { get; set; }
        public string UpstreamBalanceAmount { get; set; }
        public string UpstreamBalanceCurrency { get; set; }
        public string Uuid { get; set; }
        public string Version { get; set; }
    }
}
