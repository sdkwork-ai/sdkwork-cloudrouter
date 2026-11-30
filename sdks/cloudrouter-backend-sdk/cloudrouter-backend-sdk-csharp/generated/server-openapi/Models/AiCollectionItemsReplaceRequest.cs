using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class AiCollectionItemsReplaceRequest
    {
        public List<AiCollectionItemInput> Items { get; set; }
    }
}
