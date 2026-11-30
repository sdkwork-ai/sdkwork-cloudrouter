using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class RechargeSettingsUpdateRequest
    {
        public string BaseCurrencyCode { get; set; }
        public string BasePointsPerCny { get; set; }
        public Dictionary<string, string> CurrencyToCnyRates { get; set; }
    }
}
