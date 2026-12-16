using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.App.Models
{
    public class AppRoutingSupportedModelEntry
    {
        public List<string> Models { get; set; }
        public string VendorCode { get; set; }
    }
}
