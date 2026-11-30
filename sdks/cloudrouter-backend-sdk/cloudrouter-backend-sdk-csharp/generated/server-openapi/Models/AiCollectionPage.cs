using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class AiCollectionPage
    {
        public List<AiCollection> Items { get; set; }
        public PageInfo PageInfo { get; set; }
    }
}
