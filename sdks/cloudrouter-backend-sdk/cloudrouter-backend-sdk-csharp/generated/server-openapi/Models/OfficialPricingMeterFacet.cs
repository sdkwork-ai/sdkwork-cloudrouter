using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class OfficialPricingMeterFacet
    {
        public string Code { get; set; }
        public string Count { get; set; }
        public string DisplayName { get; set; }
        public string Id { get; set; }
        public string UnitCode { get; set; }
    }
}
