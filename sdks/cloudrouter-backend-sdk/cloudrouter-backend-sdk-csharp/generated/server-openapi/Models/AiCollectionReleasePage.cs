using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class AiCollectionReleasePage
    {
        public List<AiCollectionRelease> Items { get; set; }
        public PageInfo PageInfo { get; set; }
    }
}
