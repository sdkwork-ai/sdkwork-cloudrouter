using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class AdminServiceNodePage
    {
        public List<Dictionary<string, string>> Items { get; set; }
        public PageInfo PageInfo { get; set; }
    }
}
