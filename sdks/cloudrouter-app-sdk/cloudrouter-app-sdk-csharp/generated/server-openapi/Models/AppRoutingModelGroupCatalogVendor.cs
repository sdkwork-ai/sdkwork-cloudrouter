using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.App.Models
{
    public class AppRoutingModelGroupCatalogVendor
    {
        public List<AppRoutingModelGroupCatalogModel> Models { get; set; }
        public string VendorCode { get; set; }
        public string VendorName { get; set; }
    }
}
