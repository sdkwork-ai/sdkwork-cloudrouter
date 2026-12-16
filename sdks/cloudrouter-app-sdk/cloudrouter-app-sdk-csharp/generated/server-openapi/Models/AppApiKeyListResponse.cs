using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.App.Models
{
    public class AppApiKeyListResponse
    {
        public List<AppApiKeyItem> Items { get; set; }
        public PageInfo PageInfo { get; set; }
    }
}
