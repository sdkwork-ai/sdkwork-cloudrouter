using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.App.Models
{
    public class AppApiKeyRevealResponse
    {
        public AppApiKeyItem Item { get; set; }
        public string RawKey { get; set; }
    }
}
