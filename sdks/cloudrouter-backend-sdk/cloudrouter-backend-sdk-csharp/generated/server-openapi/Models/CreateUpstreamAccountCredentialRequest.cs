using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class CreateUpstreamAccountCredentialRequest
    {
        public string CredentialName { get; set; }
        public string? ExpiresAt { get; set; }
        public int? Priority { get; set; }
        public string Secret { get; set; }
    }
}
