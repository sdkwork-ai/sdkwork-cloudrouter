using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class UpstreamSupplierRechargeOverview
    {
        public string AccountCode { get; set; }
        public string AccountId { get; set; }
        public string Agreement { get; set; }
        public UpstreamRechargeBalance Balance { get; set; }
        public string CurrencyCode { get; set; }
        public bool CustomAmountSupported { get; set; }
        public string Id { get; set; }
        public string MaxAmount { get; set; }
        public string MinAmount { get; set; }
        public List<UpstreamRechargeOption> Options { get; set; }
        public string PointsUnit { get; set; }
        public string RefreshedAt { get; set; }
        public string SupplierId { get; set; }
        public string SupplierName { get; set; }
        public string SupplierType { get; set; }
    }
}
