using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class VerifyUpstreamAccountRequest
    {
        public string? CredentialId { get; set; }
        public string? EndpointId { get; set; }
        public int? TimeoutMs { get; set; }
    }
}
