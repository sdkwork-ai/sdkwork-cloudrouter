using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.App.Models
{
    public class RuntimeEventListResponse
    {
        public List<RuntimeEventItem> Items { get; set; }
        public PageInfo PageInfo { get; set; }
    }
}
