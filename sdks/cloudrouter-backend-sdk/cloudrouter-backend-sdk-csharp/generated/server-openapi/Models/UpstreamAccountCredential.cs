using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class UpstreamAccountCredential
    {
        public string AuthMethodCode { get; set; }
        public string CredentialName { get; set; }
        public string CredentialVersion { get; set; }
        public string ExpiresAt { get; set; }
        public string Id { get; set; }
        public bool IsActive { get; set; }
        public string LastRotatedAt { get; set; }
        public string LastUsedAt { get; set; }
        public string LastVerifiedAt { get; set; }
        public string MaskedLabel { get; set; }
        public int Priority { get; set; }
        public int Status { get; set; }
    }
}
