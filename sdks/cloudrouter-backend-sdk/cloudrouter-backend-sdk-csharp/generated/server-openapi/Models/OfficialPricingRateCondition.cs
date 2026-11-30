using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class OfficialPricingRateCondition
    {
        public string DimensionCode { get; set; }
        public string OperatorCode { get; set; }
        public string Value { get; set; }
    }
}
