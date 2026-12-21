using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Open.Models
{
    public class OpenAiModelGroupList
    {
        public List<OpenAiModelGroup> Data { get; set; }
        public string Object { get; set; }
    }
}
