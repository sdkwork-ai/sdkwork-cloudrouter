using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.App.Models
{
    public class AppRoutingModelGroupCatalogModel
    {
        public string CatalogKey { get; set; }
        public List<string> DefaultGroupCodes { get; set; }
        public string? DefaultSource { get; set; }
        public string DisplayName { get; set; }
        public List<AppRoutingModelGroupOption> Groups { get; set; }
        public List<string> Modalities { get; set; }
        public string Model { get; set; }
        public string VendorCode { get; set; }
    }
}
