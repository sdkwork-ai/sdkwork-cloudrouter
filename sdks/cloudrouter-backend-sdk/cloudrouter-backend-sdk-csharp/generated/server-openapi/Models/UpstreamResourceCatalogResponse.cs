using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class UpstreamResourceCatalogResponse
    {
        public List<UpstreamResourceGroupCatalogItem> ResourceGroups { get; set; }
        public List<UpstreamResourceCatalogItem> Resources { get; set; }
    }
}
