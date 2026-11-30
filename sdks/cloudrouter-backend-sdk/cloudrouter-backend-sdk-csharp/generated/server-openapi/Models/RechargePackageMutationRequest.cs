using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class RechargePackageMutationRequest
    {
        public string BonusPoints { get; set; }
        public string CurrencyCode { get; set; }
        public int Discount { get; set; }
        public string PriceAmount { get; set; }
        public string Status { get; set; }
    }
}
