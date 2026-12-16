using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.App.Models
{
    public class AppRoutingModelGroups
    {
        public List<AppRoutingModelGroupOption> Groups { get; set; }
        public string Model { get; set; }
    }
}
