using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class UpstreamRechargeOption
    {
        public int BonusPoints { get; set; }
        public string CurrencyCode { get; set; }
        public int GrantAmount { get; set; }
        public string Label { get; set; }
        public string PackageId { get; set; }
        public int Points { get; set; }
        public string PriceAmount { get; set; }
        public bool Recommended { get; set; }
    }
}
