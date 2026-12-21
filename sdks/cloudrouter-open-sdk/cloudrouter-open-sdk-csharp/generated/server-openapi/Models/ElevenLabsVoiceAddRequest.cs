using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Open.Models
{
    public class ElevenLabsVoiceAddRequest
    {
        public string? Description { get; set; }
        public List<string> Files { get; set; }
        public Dictionary<string, string>? Labels { get; set; }
        public string Name { get; set; }
        public bool? RemoveBackgroundNoise { get; set; }
    }
}
