using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class ReactivateUpstreamAccountCredentialRequest
    {
        public string CredentialName { get; set; }
        public int? Priority { get; set; }
    }
}
