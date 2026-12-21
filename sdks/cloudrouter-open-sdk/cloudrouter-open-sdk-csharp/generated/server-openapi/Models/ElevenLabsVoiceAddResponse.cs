using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Open.Models
{
    public class ElevenLabsVoiceAddResponse
    {
        public bool? RequiresVerification { get; set; }
        public string VoiceId { get; set; }
    }
}
