using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Open.Models
{
    public class OpenAiTool
    {
        public string? Description { get; set; }
        public OpenAiFunctionDefinition? Function { get; set; }
        public string? Name { get; set; }
        public OpenAiJsonSchema? Parameters { get; set; }
        public bool? Strict { get; set; }
        public string Type { get; set; }
    }
}
