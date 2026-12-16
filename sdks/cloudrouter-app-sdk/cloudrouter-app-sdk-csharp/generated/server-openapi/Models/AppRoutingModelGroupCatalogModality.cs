using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.App.Models
{
    public class AppRoutingModelGroupCatalogModality
    {
        public string Modality { get; set; }
        public List<AppRoutingModelGroupCatalogVendor> Vendors { get; set; }
    }
}
