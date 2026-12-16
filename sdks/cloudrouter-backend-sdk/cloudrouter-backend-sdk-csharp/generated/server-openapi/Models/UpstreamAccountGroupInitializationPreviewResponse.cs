using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class UpstreamAccountGroupInitializationPreviewResponse
    {
        public List<UpstreamAccountGroupModelListEntry> Models { get; set; }
        public List<string> Vendors { get; set; }
    }
}
