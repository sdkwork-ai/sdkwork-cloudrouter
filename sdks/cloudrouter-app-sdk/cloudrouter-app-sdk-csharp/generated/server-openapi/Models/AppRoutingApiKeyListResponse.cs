using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.App.Models
{
    public class AppRoutingApiKeyListResponse
    {
        public List<AppRoutingApiKey> Items { get; set; }
        public PageInfo PageInfo { get; set; }
    }
}
