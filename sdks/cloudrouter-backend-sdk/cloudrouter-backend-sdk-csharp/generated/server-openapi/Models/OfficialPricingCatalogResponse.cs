using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class OfficialPricingCatalogResponse
    {
        public List<OfficialPricingValueFacet> Currencies { get; set; }
        public List<OfficialPricingGroupFacet> Groups { get; set; }
        public List<OfficialPricingRate> Items { get; set; }
        public List<OfficialPricingMeterFacet> Meters { get; set; }
        public PageInfo PageInfo { get; set; }
        public List<OfficialPricingRegionFacet> Regions { get; set; }
        public List<OfficialPricingValueFacet> Vendors { get; set; }
    }
}
