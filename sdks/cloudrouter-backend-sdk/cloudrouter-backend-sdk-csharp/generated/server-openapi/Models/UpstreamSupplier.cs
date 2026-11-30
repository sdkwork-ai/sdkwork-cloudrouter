using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class UpstreamSupplier
    {
        public string AdapterCode { get; set; }
        public string BalanceAmount { get; set; }
        public string BalanceCurrency { get; set; }
        public string BalanceUpdatedAt { get; set; }
        public string DefaultBaseUrl { get; set; }
        public string DefaultVendorCode { get; set; }
        public string Description { get; set; }
        public string DisplayName { get; set; }
        public string DocsUrl { get; set; }
        public int Environment { get; set; }
        public int HealthStatus { get; set; }
        public string Id { get; set; }
        public List<UpstreamSupplierModelListEntry> ModelBlacklist { get; set; }
        public List<UpstreamSupplierModelListEntry> ModelWhitelist { get; set; }
        public string ProtocolCode { get; set; }
        public List<LlmProtocolConfig> Protocols { get; set; }
        public string RegionCode { get; set; }
        public int SortOrder { get; set; }
        public int Status { get; set; }
        public string SupplierCode { get; set; }
        public string SupplierName { get; set; }
        public string SupplierType { get; set; }
        public string UpdatedAt { get; set; }
        public string Uuid { get; set; }
        public string Version { get; set; }
        public string WebsiteUrl { get; set; }
    }
}
