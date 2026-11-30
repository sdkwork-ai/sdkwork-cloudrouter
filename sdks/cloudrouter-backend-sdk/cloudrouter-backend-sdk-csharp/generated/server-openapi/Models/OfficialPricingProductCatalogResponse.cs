using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class OfficialPricingProductCatalogResponse
    {
        public List<OfficialPricingProductGroupFacet> Groups { get; set; }
        public List<OfficialPricingProductGroup> Items { get; set; }
        public PageInfo PageInfo { get; set; }
        public List<OfficialPricingProductRegionFacet> Regions { get; set; }
        public List<OfficialPricingProductVendorFacet> Vendors { get; set; }
    }
}
