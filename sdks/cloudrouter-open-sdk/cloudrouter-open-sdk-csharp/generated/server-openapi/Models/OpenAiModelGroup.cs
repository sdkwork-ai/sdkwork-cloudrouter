using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Open.Models
{
    public class OpenAiModelGroup
    {
        public string Code { get; set; }
        public bool DefaultForModel { get; set; }
        public string Id { get; set; }
        public string Name { get; set; }
        public string? SaleMultiplier { get; set; }
    }
}
